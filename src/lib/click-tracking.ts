import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import type { ClickAdType } from "@/lib/clicks";
import { Click } from "@/models/Click";

type TrackClickInput = {
  adId: string;
  adType: ClickAdType;
  ownerEmail: string;
  trackingToken: string;
  targetUrl: string;
  platform?: string;
  requestMeta?: Record<string, unknown>;
};

export async function trackClickFromRequest(request: Request, input: TrackClickInput) {
  const session = await getServerSession(authOptions);
  const url = new URL(request.url);
  const headers = request.headers;
  const forwardedFor = headers.get("x-forwarded-for") || "";
  const realIp = headers.get("x-real-ip") || "";
  const cfConnectingIp = headers.get("cf-connecting-ip") || "";
  const ip = pickClientIp(forwardedFor, realIp, cfConnectingIp);
  const userAgent = headers.get("user-agent") || "";
  const isBot = detectBot(userAgent, headers.get("sec-ch-ua") || "");

  await connectToDatabase();
  await Click.create({
    adId: input.adId,
    adType: input.adType,
    ownerEmail: input.ownerEmail.toLowerCase(),
    trackingToken: input.trackingToken,
    targetUrl: input.targetUrl,
    platform: normalizeText(input.platform),
    ip,
    isBot,
    method: request.method.toUpperCase(),
    path: url.pathname,
    queryString: url.search ? url.search.slice(1) : "",
    userAgent: normalizeText(userAgent),
    referer: normalizeText(headers.get("referer")),
    origin: normalizeText(headers.get("origin")),
    host: normalizeText(headers.get("host")),
    acceptLanguage: normalizeText(headers.get("accept-language")),
    acceptEncoding: normalizeText(headers.get("accept-encoding")),
    secChUa: normalizeText(headers.get("sec-ch-ua")),
    secChUaMobile: normalizeText(headers.get("sec-ch-ua-mobile")),
    secChUaPlatform: normalizeText(headers.get("sec-ch-ua-platform")),
    xForwardedFor: normalizeText(forwardedFor),
    xRealIp: normalizeText(realIp),
    cfConnectingIp: normalizeText(cfConnectingIp),
    cfIpCountry: normalizeText(headers.get("cf-ipcountry")),
    cfRegion: normalizeText(headers.get("cf-region")),
    cfCity: normalizeText(headers.get("cf-ipcity")),
    cfTimezone: normalizeText(headers.get("cf-timezone")),
    requestHeaders: extractInspectableHeaders(headers),
    requestMeta: input.requestMeta || {},
    sessionUserId: session?.user?.id || "",
    sessionUserRole: session?.user?.role,
    sessionUserEmail: session?.user?.email?.toLowerCase() || "",
  });
}

export function detectBot(userAgent: string, secChUa: string) {
  const source = `${userAgent} ${secChUa}`.toLowerCase();
  return /(bot|spider|crawler|headless|slurp|bingpreview|facebookexternalhit|monitoring|preview)/i.test(source);
}

export function pickClientIp(forwardedFor: string, realIp: string, cfConnectingIp: string) {
  const forwardedFirst = forwardedFor
    .split(",")
    .map((item) => item.trim())
    .find(Boolean);

  return forwardedFirst || realIp || cfConnectingIp || "0.0.0.0";
}

function normalizeText(value: string | null | undefined) {
  return value?.trim() || "";
}

function extractInspectableHeaders(headers: Headers) {
  const allowedKeys = new Set([
    "accept",
    "accept-language",
    "accept-encoding",
    "cache-control",
    "sec-fetch-site",
    "sec-fetch-mode",
    "sec-fetch-dest",
    "sec-ch-ua",
    "sec-ch-ua-mobile",
    "sec-ch-ua-platform",
    "user-agent",
    "referer",
    "origin",
    "host",
    "x-forwarded-for",
    "x-real-ip",
    "cf-connecting-ip",
    "cf-ipcountry",
    "cf-region",
    "cf-ipcity",
    "cf-timezone",
    "cf-ray",
    "cf-visitor",
  ]);

  const result: Record<string, string> = {};
  headers.forEach((value, key) => {
    if (allowedKeys.has(key.toLowerCase())) {
      result[key.toLowerCase()] = value;
    }
  });
  return result;
}
