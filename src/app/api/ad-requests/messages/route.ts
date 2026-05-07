import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { canAssignRequest } from "@/lib/ad-requests";
import { connectToDatabase } from "@/lib/db";
import { AdRequest } from "@/models/AdRequest";
import { AdRequestMessage } from "@/models/AdRequestMessage";

const createMessageSchema = z.object({
  requestId: z.string().trim().min(1),
  text: z.string().trim().min(1).max(2000),
});

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const requestId = searchParams.get("requestId") || "";
  if (!requestId) {
    return NextResponse.json({ message: "requestId is required" }, { status: 400 });
  }

  await connectToDatabase();
  const adRequest = await AdRequest.findById(requestId).lean();
  if (!adRequest) {
    return NextResponse.json({ message: "Request not found" }, { status: 404 });
  }
  if (session.user.role === "client" && adRequest.ownerUserId.toString() !== session.user.id) {
    return NextResponse.json({ message: "Request not found" }, { status: 404 });
  }

  const messages = await AdRequestMessage.find({ requestId }).sort({ createdAt: 1 }).lean();
  return NextResponse.json({ messages: messages.map(toMessageDto) });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();
  const adRequest = await AdRequest.findById(parsed.data.requestId).lean();
  if (!adRequest) {
    return NextResponse.json({ message: "Request not found" }, { status: 404 });
  }

  const isClientOwner = session.user.role === "client" && adRequest.ownerUserId.toString() === session.user.id;
  const isAssignee =
    (session.user.role === "developer" || session.user.role === "designer") &&
    adRequest.assigneeUserId?.toString() === session.user.id;

  if (!(isClientOwner || isAssignee || canAssignRequest(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const created = await AdRequestMessage.create({
    requestId: parsed.data.requestId,
    authorUserId: session.user.id,
    authorName: session.user.name || session.user.email || "User",
    authorRole: session.user.role,
    text: parsed.data.text,
  });

  return NextResponse.json({ message: toMessageDto(created.toObject()) }, { status: 201 });
}

function toMessageDto(record: {
  _id: { toString: () => string };
  authorName: string;
  authorRole: string;
  text: string;
  createdAt: Date;
}) {
  return {
    id: record._id.toString(),
    authorName: record.authorName,
    authorRole: record.authorRole,
    text: record.text,
    createdAt: record.createdAt,
  };
}

