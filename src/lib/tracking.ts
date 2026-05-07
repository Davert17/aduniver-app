import { randomBytes } from "crypto";

export function generateTrackingToken(prefix: "landing" | "social") {
  return `${prefix}_${randomBytes(10).toString("hex")}`;
}

export function buildTrackingPath(token: string) {
  return `/track/${encodeURIComponent(token)}`;
}
