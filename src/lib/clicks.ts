import type { UserRole } from "@/lib/constants/roles";

export type ClickAdType = "landing-sites" | "social-banners";

export function canViewClicks(role: UserRole) {
  return role === "admin" || role === "manager" || role === "client";
}
