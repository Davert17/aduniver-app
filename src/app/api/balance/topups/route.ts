import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { BalanceTopUp } from "@/models/BalanceTopUp";
import { User } from "@/models/User";

const createTopUpSchema = z.object({
  amount: z.coerce.number().min(1).max(1_000_000),
  cardIndex: z.coerce.number().int().min(0).max(20),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  await connectToDatabase();

  if (session.user.role === "client") {
    const [user, topups] = await Promise.all([
      User.findById(session.user.id).select({ balance: 1 }).lean(),
      BalanceTopUp.find({ clientUserId: session.user.id }).sort({ createdAt: -1 }).lean(),
    ]);
    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }
    return NextResponse.json({
      balance: Number(user.balance || 0),
      rows: topups.map((topup) => ({
        id: topup._id.toString(),
        clientEmail: topup.clientEmail,
        clientName: topup.clientName,
        amount: topup.amount,
        cardBrand: topup.cardBrand,
        cardLast4: topup.cardLast4,
        cardHolderName: topup.cardHolderName,
        createdAt: topup.createdAt,
      })),
    });
  }

  if (session.user.role === "admin" || session.user.role === "manager") {
    const topups = await BalanceTopUp.find().sort({ createdAt: -1 }).lean();
    return NextResponse.json({
      rows: topups.map((topup) => ({
        id: topup._id.toString(),
        clientEmail: topup.clientEmail,
        clientName: topup.clientName,
        amount: topup.amount,
        cardBrand: topup.cardBrand,
        cardLast4: topup.cardLast4,
        cardHolderName: topup.cardHolderName,
        createdAt: topup.createdAt,
      })),
    });
  }

  return NextResponse.json({ message: "Forbidden" }, { status: 403 });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "client") {
    return NextResponse.json({ message: "Only clients can top up balance" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createTopUpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();
  const user = await User.findById(session.user.id).lean();
  if (!user) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }
  const cards = Array.isArray(user.paymentCards) ? user.paymentCards : [];
  const selectedCard = cards[parsed.data.cardIndex];
  if (!selectedCard) {
    return NextResponse.json({ message: "Selected card is not available" }, { status: 400 });
  }

  const [updatedUser] = await Promise.all([
    User.findByIdAndUpdate(session.user.id, { $inc: { balance: parsed.data.amount } }, { new: true }).lean(),
    BalanceTopUp.create({
      clientUserId: user._id,
      clientEmail: user.email,
      clientName: user.name,
      amount: parsed.data.amount,
      cardBrand: selectedCard.brand,
      cardLast4: selectedCard.last4,
      cardHolderName: selectedCard.holderName,
    }),
  ]);

  if (!updatedUser) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }

  return NextResponse.json({
    message: "Balance topped up",
    balance: Number(updatedUser.balance || 0),
  });
}
