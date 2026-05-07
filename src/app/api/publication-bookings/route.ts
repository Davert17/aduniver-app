import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { canViewBillboards } from "@/lib/billboards";
import { connectToDatabase } from "@/lib/db";
import { Billboard } from "@/models/Billboard";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";
import { PublicationBooking } from "@/models/PublicationBooking";
import { User } from "@/models/User";

const createBookingSchema = z.object({
  outdoorScreenAdId: z.string().trim().min(1),
  startDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  await connectToDatabase();
  const baseQuery = session.user.role === "client" ? { clientUserId: session.user.id } : {};
  if (session.user.role !== "client" && !canViewBillboards(session.user.role) && session.user.role !== "admin" && session.user.role !== "manager") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const [bookings, outdoorAds, billboards] = await Promise.all([
    PublicationBooking.find(baseQuery).sort({ startDate: 1 }).lean(),
    OutdoorScreenAd.find().select({ _id: 1, campaignName: 1, screenCode: 1 }).lean(),
    Billboard.find().select({ _id: 1, code: 1, city: 1 }).lean(),
  ]);

  const outdoorMap = new Map(outdoorAds.map((item) => [item._id.toString(), item]));
  const billboardMap = new Map(billboards.map((item) => [item._id.toString(), item]));

  return NextResponse.json({
    rows: bookings.map((booking) => {
      const outdoor = outdoorMap.get(booking.outdoorScreenAdId.toString());
      const billboard = billboardMap.get(booking.billboardId.toString());
      return {
        id: booking._id.toString(),
        outdoorScreenAdId: booking.outdoorScreenAdId.toString(),
        billboardId: booking.billboardId.toString(),
        campaignName: outdoor?.campaignName || "—",
        screenCode: outdoor?.screenCode || "—",
        billboardCode: billboard?.code || "—",
        billboardCity: billboard?.city || "—",
        clientEmail: booking.clientEmail,
        startDate: booking.startDate,
        endDate: booking.endDate,
        days: booking.days,
        dayPrice: booking.dayPrice,
        totalPrice: booking.totalPrice,
        status: booking.status,
      };
    }),
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role || !session.user.email) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "client") {
    return NextResponse.json({ message: "Only clients can create publication bookings" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }
  if (!isValidObjectId(parsed.data.outdoorScreenAdId)) {
    return NextResponse.json({ message: "Invalid outdoor screen id" }, { status: 400 });
  }

  const startDate = parseDay(parsed.data.startDate);
  const endDate = parseDay(parsed.data.endDate);
  if (!startDate || !endDate) {
    return NextResponse.json({ message: "Invalid booking dates" }, { status: 400 });
  }
  if (endDate.getTime() < startDate.getTime()) {
    return NextResponse.json({ message: "Дата завершення не може бути раніше дати початку." }, { status: 400 });
  }

  const days = calculateInclusiveDays(startDate, endDate);
  if (days < 1 || days > 365) {
    return NextResponse.json({ message: "Період публікації має бути від 1 до 365 днів." }, { status: 400 });
  }

  await connectToDatabase();
  const outdoorAd = await OutdoorScreenAd.findById(parsed.data.outdoorScreenAdId).lean();
  if (!outdoorAd) {
    return NextResponse.json({ message: "Outdoor screen ad not found" }, { status: 404 });
  }
  if (String(outdoorAd.owner || "").toLowerCase() !== session.user.email.toLowerCase()) {
    return NextResponse.json({ message: "Можна бронювати лише власні рекламні екрани." }, { status: 403 });
  }
  if (!outdoorAd.billboardId) {
    return NextResponse.json({ message: "Для цієї реклами не вибрано білборд." }, { status: 400 });
  }

  const billboard = await Billboard.findById(outdoorAd.billboardId).lean();
  if (!billboard || !billboard.isActive) {
    return NextResponse.json({ message: "Білборд не знайдено або він вимкнений." }, { status: 400 });
  }

  const dayPrice = Number(billboard.dayPrice || 0);
  if (dayPrice <= 0) {
    return NextResponse.json({ message: "Для обраного білборда ще не встановлено ціну за день." }, { status: 400 });
  }
  const totalPrice = dayPrice * days;

  const updatedUser = await User.findOneAndUpdate(
    { _id: session.user.id, balance: { $gte: totalPrice } },
    { $inc: { balance: -totalPrice } },
    { new: true }
  ).lean();
  if (!updatedUser) {
    return NextResponse.json({ message: "Недостатньо коштів на балансі для цієї публікації." }, { status: 400 });
  }

  try {
    const created = await PublicationBooking.create({
      outdoorScreenAdId: outdoorAd._id,
      billboardId: billboard._id,
      clientUserId: updatedUser._id,
      clientEmail: updatedUser.email,
      clientName: updatedUser.name,
      startDate,
      endDate,
      days,
      dayPrice,
      totalPrice,
      status: "scheduled",
    });

    return NextResponse.json(
      {
        row: {
          id: created._id.toString(),
          outdoorScreenAdId: created.outdoorScreenAdId.toString(),
          billboardId: created.billboardId.toString(),
          startDate: created.startDate,
          endDate: created.endDate,
          days: created.days,
          dayPrice: created.dayPrice,
          totalPrice: created.totalPrice,
          status: created.status,
        },
        balance: Number(updatedUser.balance || 0),
      },
      { status: 201 }
    );
  } catch (error) {
    await User.findByIdAndUpdate(updatedUser._id, { $inc: { balance: totalPrice } });
    throw error;
  }
}

function parseDay(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}

function calculateInclusiveDays(startDate: Date, endDate: Date) {
  const ms = endDate.getTime() - startDate.getTime();
  return Math.floor(ms / 86_400_000) + 1;
}
