import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { canManageBillboards, canViewBillboards } from "@/lib/billboards";
import { connectToDatabase } from "@/lib/db";
import { Billboard } from "@/models/Billboard";

const ipv4Regex =
  /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;

const createSchema = z.object({
  code: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(140),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().min(3).max(220),
  dayPrice: z.coerce.number().min(0).max(10_000_000).default(1000),
  ipAddress: z.string().trim().regex(ipv4Regex, "Invalid IPv4 address"),
  accessToken: z.string().trim().min(6).max(255),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  isActive: z.boolean().optional(),
});

const updateSchema = z.object({
  code: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().min(2).max(140).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  address: z.string().trim().min(3).max(220).optional(),
  dayPrice: z.coerce.number().min(0).max(10_000_000).optional(),
  ipAddress: z.string().trim().regex(ipv4Regex, "Invalid IPv4 address").optional(),
  accessToken: z.string().trim().min(6).max(255).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  isActive: z.boolean().optional(),
});

const updateRequestSchema = z.object({
  id: z.string().trim().min(1),
  changes: z.record(z.string(), z.unknown()),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (!canViewBillboards(session.user.role)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  await connectToDatabase();
  const records = await Billboard.find().sort({ createdAt: -1 }).lean();

  return NextResponse.json({
    rows: records.map((record) => ({
      id: record._id.toString(),
      code: record.code,
      title: record.title,
      city: record.city,
      address: record.address,
      dayPrice: Number(record.dayPrice || 0),
      ipAddress: record.ipAddress,
      accessToken: record.accessToken,
      latitude: record.latitude,
      longitude: record.longitude,
      isActive: Boolean(record.isActive),
    })),
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (!canManageBillboards(session.user.role)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();
  try {
    const created = await Billboard.create({
      ...parsed.data,
      code: parsed.data.code.toUpperCase(),
    });

    return NextResponse.json(
      {
        row: {
          id: created._id.toString(),
          code: created.code,
          title: created.title,
          city: created.city,
          address: created.address,
          dayPrice: Number(created.dayPrice || 0),
          ipAddress: created.ipAddress,
          accessToken: created.accessToken,
          latitude: created.latitude,
          longitude: created.longitude,
          isActive: Boolean(created.isActive),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ message: "Білборд з таким кодом вже існує." }, { status: 409 });
    }
    throw error;
  }
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (!canManageBillboards(session.user.role)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsedRequest = updateRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  const validatedChanges = updateSchema.safeParse(parsedRequest.data.changes);
  if (!validatedChanges.success) {
    return NextResponse.json({ message: "Invalid fields" }, { status: 400 });
  }

  const filteredChanges: Record<string, unknown> = Object.fromEntries(
    Object.entries(validatedChanges.data).filter(([, value]) => value !== undefined)
  );
  if (Object.keys(filteredChanges).length === 0) {
    return NextResponse.json({ message: "No changes provided" }, { status: 400 });
  }
  if (typeof filteredChanges.code === "string") {
    filteredChanges.code = filteredChanges.code.toUpperCase();
  }

  await connectToDatabase();
  try {
    const updated = await Billboard.findByIdAndUpdate(parsedRequest.data.id, { $set: filteredChanges }, { new: true }).lean();
    if (!updated) {
      return NextResponse.json({ message: "Record not found" }, { status: 404 });
    }

    return NextResponse.json({
      row: {
        id: updated._id.toString(),
        code: updated.code,
        title: updated.title,
        city: updated.city,
        address: updated.address,
        dayPrice: Number(updated.dayPrice || 0),
        ipAddress: updated.ipAddress,
        accessToken: updated.accessToken,
        latitude: updated.latitude,
        longitude: updated.longitude,
        isActive: Boolean(updated.isActive),
      },
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ message: "Білборд з таким кодом вже існує." }, { status: 409 });
    }
    throw error;
  }
}

function isDuplicateKeyError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: number }).code === 11000;
}
