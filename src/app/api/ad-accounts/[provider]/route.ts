import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { type UserRole } from "@/lib/constants/roles";
import { canAccessAdAccounts, canManageAllAdAccounts, canViewAdAccountCredentials, type AdAccountProvider } from "@/lib/ad-accounts";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/User";
import { GoogleAdsAccount } from "@/models/GoogleAdsAccount";
import { FacebookAdsAccount } from "@/models/FacebookAdsAccount";

const providerSchema = z.enum(["google_ads", "facebook"]);
const objectIdSchema = z.string().trim().refine((value) => Types.ObjectId.isValid(value), "Invalid object id");

const optionalTrimmedText = (max: number) =>
  z.preprocess((value) => (value === "" || value === null ? undefined : value), z.string().trim().max(max).optional());

const optionalIsoDate = z.preprocess((value) => {
  if (value === null || value === "") {
    return undefined;
  }
  return value;
}, z.coerce.date().optional());

const googleCreateSchema = z.object({
  ownerUserId: objectIdSchema.optional(),
  accountName: z.string().trim().min(2).max(140),
  customerId: z.string().trim().min(3).max(40),
  managerCustomerId: optionalTrimmedText(40),
  developerToken: optionalTrimmedText(255),
  refreshToken: optionalTrimmedText(4000),
  accessToken: optionalTrimmedText(4000),
  tokenExpiresAt: optionalIsoDate,
  currencyCode: optionalTrimmedText(20),
  timeZone: optionalTrimmedText(100),
  login: optionalTrimmedText(255),
  password: optionalTrimmedText(255),
  isTechnical: z.boolean().optional(),
  notes: optionalTrimmedText(2000),
});

const googleUpdateSchema = googleCreateSchema.partial();

const facebookCreateSchema = z.object({
  ownerUserId: objectIdSchema.optional(),
  accountName: z.string().trim().min(2).max(140),
  adAccountId: z.string().trim().min(3).max(80),
  businessManagerId: optionalTrimmedText(80),
  pageId: optionalTrimmedText(80),
  pixelId: optionalTrimmedText(80),
  accessToken: optionalTrimmedText(4000),
  tokenExpiresAt: optionalIsoDate,
  currencyCode: optionalTrimmedText(20),
  timeZone: optionalTrimmedText(100),
  login: optionalTrimmedText(255),
  password: optionalTrimmedText(255),
  isTechnical: z.boolean().optional(),
  notes: optionalTrimmedText(2000),
});

const facebookUpdateSchema = facebookCreateSchema.partial();

const updateRequestSchema = z.object({
  id: objectIdSchema,
  changes: z.record(z.string(), z.unknown()),
});

type SessionUser = {
  id: string;
  email: string;
  role: UserRole;
};

type AdAccountRecord = {
  _id: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  ownerEmail: string;
  createdByUserId: Types.ObjectId;
  createdByEmail: string;
  accountName: string;
  customerId?: string;
  adAccountId?: string;
  managerCustomerId?: string;
  developerToken?: string;
  refreshToken?: string;
  accessToken?: string;
  tokenExpiresAt?: Date;
  businessManagerId?: string;
  pageId?: string;
  pixelId?: string;
  currencyCode?: string;
  timeZone?: string;
  login?: string;
  password?: string;
  isTechnical?: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
};

export async function GET(request: Request, context: { params: Promise<{ provider: string }> }) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (!canAccessAdAccounts(sessionUser.role)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const provider = await resolveProvider(context.params);
  if (!provider) {
    return NextResponse.json({ message: "Unknown provider" }, { status: 404 });
  }

  const url = new URL(request.url);
  const ownerUserId = url.searchParams.get("ownerUserId");
  const ownerEmail = url.searchParams.get("ownerEmail");
  const isTechnicalParam = url.searchParams.get("isTechnical");

  await connectToDatabase();
  const query: Record<string, unknown> = {};
  const isManagerRole = canManageAllAdAccounts(sessionUser.role);

  if (isManagerRole) {
    if (ownerUserId) {
      if (!Types.ObjectId.isValid(ownerUserId)) {
        return NextResponse.json({ message: "Invalid ownerUserId" }, { status: 400 });
      }
      query.ownerUserId = new Types.ObjectId(ownerUserId);
    } else if (ownerEmail) {
      query.ownerEmail = ownerEmail.toLowerCase();
    }
    if (isTechnicalParam === "true" || isTechnicalParam === "false") {
      query.isTechnical = isTechnicalParam === "true";
    }
  } else {
    query.ownerUserId = new Types.ObjectId(sessionUser.id);
    query.createdByUserId = new Types.ObjectId(sessionUser.id);
    query.isTechnical = false;
  }

  const records = await findAccountsByProvider(provider, query);

  return NextResponse.json({
    rows: records.map((record) => toAccountRow(provider, record, sessionUser.role)),
  });
}

export async function POST(request: Request, context: { params: Promise<{ provider: string }> }) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (!canAccessAdAccounts(sessionUser.role)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const provider = await resolveProvider(context.params);
  if (!provider) {
    return NextResponse.json({ message: "Unknown provider" }, { status: 404 });
  }

  const body = await request.json();
  const parsedPayload = provider === "google_ads" ? googleCreateSchema.safeParse(body) : facebookCreateSchema.safeParse(body);
  if (!parsedPayload.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();

  const owner = await resolveOwner(parsedPayload.data.ownerUserId, sessionUser);
  if (!owner) {
    return NextResponse.json({ message: "Owner must be an existing client account" }, { status: 400 });
  }

  const createPayload: Record<string, unknown> = {
    ...parsedPayload.data,
    ownerUserId: owner._id,
    ownerEmail: owner.email,
    createdByUserId: new Types.ObjectId(sessionUser.id),
    createdByEmail: sessionUser.email,
  };

  if (!canManageAllAdAccounts(sessionUser.role)) {
    createPayload.ownerUserId = new Types.ObjectId(sessionUser.id);
    createPayload.ownerEmail = sessionUser.email;
    createPayload.isTechnical = false;
    delete createPayload.login;
    delete createPayload.password;
  } else if (!("isTechnical" in parsedPayload.data)) {
    createPayload.isTechnical = false;
  }

  try {
    const created = await createAccountByProvider(provider, createPayload);
    return NextResponse.json({ row: toAccountRow(provider, created, sessionUser.role) }, { status: 201 });
  } catch (error) {
    if (isMongoDuplicateError(error)) {
      return NextResponse.json({ message: "Такий акаунт вже існує для цього замовника" }, { status: 409 });
    }
    throw error;
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ provider: string }> }) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (!canAccessAdAccounts(sessionUser.role)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const provider = await resolveProvider(context.params);
  if (!provider) {
    return NextResponse.json({ message: "Unknown provider" }, { status: 404 });
  }

  const body = await request.json();
  const parsedRequest = updateRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  const parsedChanges =
    provider === "google_ads"
      ? googleUpdateSchema.safeParse(parsedRequest.data.changes)
      : facebookUpdateSchema.safeParse(parsedRequest.data.changes);
  if (!parsedChanges.success) {
    return NextResponse.json({ message: "Invalid fields" }, { status: 400 });
  }

  await connectToDatabase();
  const existing = await findAccountById(provider, parsedRequest.data.id);
  if (!existing) {
    return NextResponse.json({ message: "Account not found" }, { status: 404 });
  }

  const isManagerRole = canManageAllAdAccounts(sessionUser.role);
  if (
    !isManagerRole &&
    (existing.ownerUserId.toString() !== sessionUser.id || existing.createdByUserId.toString() !== sessionUser.id)
  ) {
    return NextResponse.json({ message: "Account not found" }, { status: 404 });
  }

  const updatePayload: Record<string, unknown> = { ...parsedChanges.data };

  if (!isManagerRole) {
    updatePayload.isTechnical = false;
    delete updatePayload.ownerUserId;
    delete updatePayload.login;
    delete updatePayload.password;
  }

  if (typeof parsedChanges.data.ownerUserId === "string" && isManagerRole) {
    const owner = await resolveOwner(parsedChanges.data.ownerUserId, sessionUser);
    if (!owner) {
      return NextResponse.json({ message: "Owner must be an existing client account" }, { status: 400 });
    }
    updatePayload.ownerUserId = owner._id;
    updatePayload.ownerEmail = owner.email;
  }

  if (!canViewAdAccountCredentials(sessionUser.role)) {
    delete updatePayload.login;
    delete updatePayload.password;
  }

  const filteredPayload = Object.fromEntries(Object.entries(updatePayload).filter(([, value]) => value !== undefined));
  if (Object.keys(filteredPayload).length === 0) {
    return NextResponse.json({ message: "No fields to update" }, { status: 400 });
  }

  try {
    const updated = await updateAccountById(provider, parsedRequest.data.id, filteredPayload);
    if (!updated) {
      return NextResponse.json({ message: "Account not found" }, { status: 404 });
    }
    return NextResponse.json({ row: toAccountRow(provider, updated, sessionUser.role) });
  } catch (error) {
    if (isMongoDuplicateError(error)) {
      return NextResponse.json({ message: "Такий акаунт вже існує для цього замовника" }, { status: 409 });
    }
    throw error;
  }
}

async function resolveProvider(paramsPromise: Promise<{ provider: string }>): Promise<AdAccountProvider | null> {
  const { provider } = await paramsPromise;
  const parsed = providerSchema.safeParse(provider);
  if (!parsed.success) {
    return null;
  }
  return parsed.data;
}

async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role || !session.user.email) {
    return null;
  }

  return {
    id: session.user.id,
    role: session.user.role,
    email: session.user.email.toLowerCase(),
  };
}

async function resolveOwner(ownerUserId: string | undefined, sessionUser: SessionUser) {
  const ownerId = canManageAllAdAccounts(sessionUser.role) ? ownerUserId : sessionUser.id;
  if (!ownerId || !Types.ObjectId.isValid(ownerId)) {
    return null;
  }
  return User.findOne({ _id: ownerId, role: "client" }).select({ _id: 1, email: 1 }).lean();
}

async function findAccountsByProvider(provider: AdAccountProvider, query: Record<string, unknown>) {
  if (provider === "google_ads") {
    return (await GoogleAdsAccount.find(query).sort({ createdAt: -1 }).lean()) as AdAccountRecord[];
  }
  return (await FacebookAdsAccount.find(query).sort({ createdAt: -1 }).lean()) as AdAccountRecord[];
}

async function createAccountByProvider(provider: AdAccountProvider, payload: Record<string, unknown>) {
  if (provider === "google_ads") {
    const created = await GoogleAdsAccount.create(payload);
    return created.toObject() as AdAccountRecord;
  }
  const created = await FacebookAdsAccount.create(payload);
  return created.toObject() as AdAccountRecord;
}

async function findAccountById(provider: AdAccountProvider, id: string) {
  if (provider === "google_ads") {
    return (await GoogleAdsAccount.findById(id).lean()) as AdAccountRecord | null;
  }
  return (await FacebookAdsAccount.findById(id).lean()) as AdAccountRecord | null;
}

async function updateAccountById(provider: AdAccountProvider, id: string, changes: Record<string, unknown>) {
  if (provider === "google_ads") {
    return (await GoogleAdsAccount.findByIdAndUpdate(id, { $set: changes }, { new: true }).lean()) as AdAccountRecord | null;
  }
  return (await FacebookAdsAccount.findByIdAndUpdate(id, { $set: changes }, { new: true }).lean()) as AdAccountRecord | null;
}

function toAccountRow(provider: AdAccountProvider, record: AdAccountRecord, role: UserRole) {
  const row: Record<string, unknown> = {
    id: record._id.toString(),
    provider,
    ownerUserId: record.ownerUserId.toString(),
    ownerEmail: record.ownerEmail,
    createdByUserId: record.createdByUserId.toString(),
    createdByEmail: record.createdByEmail,
    accountName: record.accountName,
    tokenExpiresAt: record.tokenExpiresAt ? record.tokenExpiresAt.toISOString() : "",
    currencyCode: record.currencyCode || "",
    timeZone: record.timeZone || "",
    isTechnical: Boolean(record.isTechnical),
    notes: record.notes || "",
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };

  if (provider === "google_ads") {
    row.customerId = record.customerId || "";
    row.managerCustomerId = record.managerCustomerId || "";
    row.developerToken = record.developerToken || "";
    row.refreshToken = record.refreshToken || "";
    row.accessToken = record.accessToken || "";
  } else {
    row.adAccountId = record.adAccountId || "";
    row.businessManagerId = record.businessManagerId || "";
    row.pageId = record.pageId || "";
    row.pixelId = record.pixelId || "";
    row.accessToken = record.accessToken || "";
  }

  if (canViewAdAccountCredentials(role)) {
    row.login = record.login || "";
    row.password = record.password || "";
  } else {
    row.login = "";
    row.password = "";
  }

  return row;
}

function isMongoDuplicateError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: number }).code === 11000;
}
