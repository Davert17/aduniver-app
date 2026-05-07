import { connectToDatabase } from "@/lib/db";
import { Billboard } from "@/models/Billboard";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";
import { PublicationBooking } from "@/models/PublicationBooking";

type PlacementStatus = "active" | "upcoming" | "ended";

export type SimulatorBookingSnapshot = {
  id: string;
  outdoorScreenAdId: string;
  campaignName: string;
  screenCode: string;
  bannerUrl: string;
  owner: string;
  clientName: string;
  clientEmail: string;
  startDate: string;
  endDate: string;
  days: number;
  dayPrice: number;
  totalPrice: number;
  placementStatus: PlacementStatus;
};

export type SimulatorBillboardState = {
  id: string;
  code: string;
  title: string;
  city: string;
  address: string;
  ipAddress: string;
  accessToken: string;
  dayPrice: number;
  latitude: number;
  longitude: number;
  isActive: boolean;
  activeBooking: SimulatorBookingSnapshot | null;
  nextBooking: SimulatorBookingSnapshot | null;
  playlist: SimulatorBookingSnapshot[];
};

export type SimulatorStatePayload = {
  generatedAt: string;
  totals: {
    billboards: number;
    onlineBillboards: number;
    activePublications: number;
    upcomingPublications: number;
  };
  billboards: SimulatorBillboardState[];
};

export async function getSimulatorState(referenceDate = new Date()): Promise<SimulatorStatePayload> {
  await connectToDatabase();

  const [billboards, bookings, outdoorAds] = await Promise.all([
    Billboard.find().sort({ city: 1, code: 1 }).lean(),
    PublicationBooking.find({ status: "scheduled" }).sort({ startDate: 1, createdAt: 1 }).lean(),
    OutdoorScreenAd.find().select({ _id: 1, campaignName: 1, screenCode: 1, bannerUrl: 1, owner: 1 }).lean(),
  ]);

  const outdoorById = new Map(
    outdoorAds.map((record) => [
      record._id.toString(),
      {
        campaignName: record.campaignName,
        screenCode: record.screenCode,
        bannerUrl: record.bannerUrl || "",
        owner: record.owner || "",
      },
    ])
  );

  const nowDayIndex = toUtcDayIndex(referenceDate);
  const bookingsByBillboard = new Map<string, SimulatorBookingSnapshot[]>();

  for (const booking of bookings) {
    const billboardId = toIdString(booking.billboardId);
    if (!billboardId) {
      continue;
    }

    const outdoorScreenAdId = toIdString(booking.outdoorScreenAdId);
    const outdoor = outdoorById.get(outdoorScreenAdId);
    const startDate = new Date(booking.startDate);
    const endDate = new Date(booking.endDate);
    const startDay = toUtcDayIndex(startDate);
    const endDay = toUtcDayIndex(endDate);

    const placementStatus: PlacementStatus =
      startDay <= nowDayIndex && nowDayIndex <= endDay ? "active" : startDay > nowDayIndex ? "upcoming" : "ended";

    const snapshot: SimulatorBookingSnapshot = {
      id: booking._id.toString(),
      outdoorScreenAdId,
      campaignName: outdoor?.campaignName || "Невідома кампанія",
      screenCode: outdoor?.screenCode || "—",
      bannerUrl: outdoor?.bannerUrl || "",
      owner: outdoor?.owner || "",
      clientName: booking.clientName,
      clientEmail: booking.clientEmail,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      days: Number(booking.days || 0),
      dayPrice: Number(booking.dayPrice || 0),
      totalPrice: Number(booking.totalPrice || 0),
      placementStatus,
    };

    const current = bookingsByBillboard.get(billboardId) || [];
    current.push(snapshot);
    bookingsByBillboard.set(billboardId, current);
  }

  const billboardsState: SimulatorBillboardState[] = billboards.map((billboard) => {
    const billboardId = billboard._id.toString();
    const scheduled = bookingsByBillboard.get(billboardId) || [];
    const activeBooking = scheduled.find((item) => item.placementStatus === "active") || null;
    const nextBooking = scheduled.find((item) => item.placementStatus === "upcoming") || null;
    const playlist = scheduled.filter((item) => item.placementStatus !== "ended").slice(0, 6);

    return {
      id: billboardId,
      code: billboard.code,
      title: billboard.title,
      city: billboard.city,
      address: billboard.address,
      ipAddress: billboard.ipAddress,
      accessToken: billboard.accessToken,
      dayPrice: Number(billboard.dayPrice || 0),
      latitude: Number(billboard.latitude || 0),
      longitude: Number(billboard.longitude || 0),
      isActive: Boolean(billboard.isActive),
      activeBooking,
      nextBooking,
      playlist,
    };
  });

  const onlineBillboards = billboardsState.filter((item) => item.isActive).length;
  const activePublications = billboardsState.filter((item) => item.activeBooking).length;
  const upcomingPublications = billboardsState.filter((item) => item.nextBooking).length;

  return {
    generatedAt: referenceDate.toISOString(),
    totals: {
      billboards: billboardsState.length,
      onlineBillboards,
      activePublications,
      upcomingPublications,
    },
    billboards: billboardsState,
  };
}

function toUtcDayIndex(date: Date) {
  return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86_400_000);
}

function toIdString(value: unknown) {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "object" && value && "toString" in value) {
    return (value as { toString: () => string }).toString();
  }
  return "";
}
