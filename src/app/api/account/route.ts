import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { hash } from "bcryptjs";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/User";

const paymentCardSchema = z.object({
  holderName: z.string().trim().min(2).max(80),
  brand: z.string().trim().min(2).max(30),
  last4: z.string().trim().regex(/^\d{4}$/),
  expiry: z.string().trim().regex(/^(0[1-9]|1[0-2])\/\d{2}$/),
});

const updateAccountSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(120).optional(),
  company: z.string().trim().max(120).optional(),
  paymentCards: z.array(paymentCardSchema).max(5).optional(),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  await connectToDatabase();
  const user = await User.findById(session.user.id).lean();
  if (!user) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }

  return NextResponse.json({
    name: user.name,
    email: user.email,
    role: user.role,
    balance: Number(user.balance || 0),
    company: user.company || "",
    paymentCards: Array.isArray(user.paymentCards) ? user.paymentCards : [],
  });
}

export async function PUT(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = updateAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();
  const existingUser = await User.findById(session.user.id).lean();
  if (!existingUser) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const emailOwner = await User.findOne({ email: normalizedEmail, _id: { $ne: session.user.id } }).lean();
  if (emailOwner) {
    return NextResponse.json({ message: "Email already in use" }, { status: 409 });
  }

  const updatePayload: {
    name: string;
    email: string;
    company: string;
    paymentCards: Array<{ holderName: string; brand: string; last4: string; expiry: string }>;
    passwordHash?: string;
  } = {
    name: parsed.data.name,
    email: normalizedEmail,
    company: "",
    paymentCards: [],
  };

  if (parsed.data.password) {
    updatePayload.passwordHash = await hash(parsed.data.password, 12);
  }

  if (existingUser.role === "client") {
    const normalizedCards = parsed.data.paymentCards || [];
    updatePayload.company = parsed.data.company || "";
    updatePayload.paymentCards = normalizedCards;
  }

  const updated = await User.findByIdAndUpdate(
    session.user.id,
    {
      $set: updatePayload,
    },
    { new: true }
  ).lean();

  if (!updated) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }

  return NextResponse.json({
    message: "Profile updated",
    name: updated.name,
    email: updated.email,
    role: updated.role,
    balance: Number(updated.balance || 0),
    company: updated.company || "",
    paymentCards: Array.isArray(updated.paymentCards) ? updated.paymentCards : [],
  });
}
