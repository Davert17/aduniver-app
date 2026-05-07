import type { AdType } from "@/lib/ads-permissions";
import type { UserRole } from "@/lib/constants/roles";

export const REQUEST_STATUSES = [
  "pending_review",
  "design_in_progress",
  "design_review",
  "ad_development",
  "review",
  "ready",
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  pending_review: "На розгляді",
  design_in_progress: "Розробка дизайну",
  design_review: "Дизайн рев'ю",
  ad_development: "Розробка реклами",
  review: "Рев'ю",
  ready: "Готово",
};

export const REQUEST_AD_TYPE_LABELS: Record<AdType, string> = {
  "landing-sites": "Лендінг",
  "outdoor-screens": "Вуличний екран",
  "social-banners": "Соц-банер",
};

export const REQUEST_ASSIGNEE_ROLES = ["developer", "designer", "manager"] as const;

export type RequestAssigneeRole = (typeof REQUEST_ASSIGNEE_ROLES)[number];

export function canAssignRequest(userRole: UserRole) {
  return userRole === "admin" || userRole === "manager";
}

export function canEditRequestByRole(userRole: UserRole) {
  return userRole === "admin" || userRole === "manager" || userRole === "developer" || userRole === "designer";
}

export function canCommentByRole(userRole: UserRole) {
  return canEditRequestByRole(userRole) || userRole === "client";
}
