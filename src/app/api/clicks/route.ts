import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import type { ClickAdType } from "@/lib/clicks";
import { canViewClicks } from "@/lib/clicks";
import { trackClickFromRequest } from "@/lib/click-tracking";
import { connectToDatabase } from "@/lib/db";
import { Click } from "@/models/Click";

const createClickSchema = z.object({
  ad_id: z.string().trim().min(1).max(120),
  ad_type: z.enum(["landing-sites", "social-banners"]).optional(),
  owner_email: z.string().trim().email().optional(),
  tracking_token: z.string().trim().max(120).optional(),
  target_url: z.string().trim().max(4000).optional(),
  platform: z.string().trim().min(1).max(120).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});

const queryLimitSchema = z.coerce.number().int().min(1).max(1000).optional();
const queryDateSchema = z.preprocess((value) => (value ? value : undefined), z.coerce.date().optional());

export async function POST(request: Request) {
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = createClickSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  if (!parsed.data.ad_type || !parsed.data.owner_email || !parsed.data.tracking_token || !parsed.data.target_url) {
    return NextResponse.json(
      { message: "ad_type, owner_email, tracking_token and target_url are required for click tracking" },
      { status: 400 }
    );
  }

  await trackClickFromRequest(request, {
    adId: parsed.data.ad_id,
    adType: parsed.data.ad_type,
    ownerEmail: parsed.data.owner_email,
    trackingToken: parsed.data.tracking_token,
    targetUrl: parsed.data.target_url,
    platform: parsed.data.platform,
    requestMeta: parsed.data.meta,
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (!canViewClicks(session.user.role)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const adId = url.searchParams.get("ad_id") || "";
  const adType = url.searchParams.get("ad_type") || "";
  const platform = url.searchParams.get("platform") || "";
  const ip = url.searchParams.get("ip") || "";
  const isBotParam = url.searchParams.get("is_bot");

  const parsedLimit = queryLimitSchema.safeParse(url.searchParams.get("limit"));
  if (!parsedLimit.success && url.searchParams.get("limit")) {
    return NextResponse.json({ message: "Invalid limit" }, { status: 400 });
  }
  const parsedFrom = queryDateSchema.safeParse(url.searchParams.get("from"));
  const parsedTo = queryDateSchema.safeParse(url.searchParams.get("to"));
  if (!parsedFrom.success || !parsedTo.success) {
    return NextResponse.json({ message: "Invalid date filter" }, { status: 400 });
  }

  const query: Record<string, unknown> = {};
  if (session.user.role === "client") {
    query.ownerEmail = (session.user.email || "").toLowerCase();
  }
  if (adId) {
    query.adId = adId.trim();
  }
  if (adType === "landing-sites" || adType === "social-banners") {
    query.adType = adType as ClickAdType;
  }
  if (platform) {
    query.platform = platform.trim().toLowerCase();
  }
  if (ip) {
    query.ip = ip.trim();
  }
  if (isBotParam === "true" || isBotParam === "false") {
    query.isBot = isBotParam === "true";
  }
  if (parsedFrom.data || parsedTo.data) {
    query.createdAt = {};
    if (parsedFrom.data) {
      (query.createdAt as Record<string, unknown>).$gte = parsedFrom.data;
    }
    if (parsedTo.data) {
      (query.createdAt as Record<string, unknown>).$lte = parsedTo.data;
    }
  }

  await connectToDatabase();
  const records = await Click.find(query).sort({ createdAt: -1 }).limit(parsedLimit.data || 200).lean();

  return NextResponse.json({
    rows: records.map((record) => ({
      id: record._id.toString(),
      ad_id: record.adId,
      ad_type: record.adType || "",
      owner_email: record.ownerEmail || "",
      tracking_token: record.trackingToken || "",
      target_url: record.targetUrl || "",
      platform: record.platform || "",
      ip: record.ip,
      is_bot: Boolean(record.isBot),
      created_at: record.createdAt,
      method: record.method,
      path: record.path,
      query: record.queryString || "",
      user_agent: record.userAgent || "",
      referer: record.referer || "",
      origin: record.origin || "",
      host: record.host || "",
      accept_language: record.acceptLanguage || "",
      sec_ch_ua: record.secChUa || "",
      sec_ch_ua_mobile: record.secChUaMobile || "",
      sec_ch_ua_platform: record.secChUaPlatform || "",
      cf_ip_country: record.cfIpCountry || "",
      cf_region: record.cfRegion || "",
      cf_city: record.cfCity || "",
      cf_timezone: record.cfTimezone || "",
      request_headers: record.requestHeaders || {},
      request_meta: record.requestMeta || {},
      session_user_id: record.sessionUserId || "",
      session_user_role: record.sessionUserRole || "",
      session_user_email: record.sessionUserEmail || "",
    })),
  });
}
