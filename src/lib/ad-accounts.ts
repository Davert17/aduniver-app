import type { UserRole } from "@/lib/constants/roles";

export const AD_ACCOUNT_PROVIDERS = ["google_ads", "facebook"] as const;

export type AdAccountProvider = (typeof AD_ACCOUNT_PROVIDERS)[number];

export type AdAccountOptionDto = {
  id: string;
  provider: AdAccountProvider;
  accountName: string;
  ownerUserId: string;
  ownerEmail: string;
  isTechnical: boolean;
  label: string;
};

export function canAccessAdAccounts(role: UserRole) {
  return role === "admin" || role === "manager" || role === "client";
}

export function canManageAllAdAccounts(role: UserRole) {
  return role === "admin" || role === "manager";
}

export function canViewAdAccountCredentials(role: UserRole) {
  return role === "admin" || role === "manager";
}

export function getAdAccountProviderLabel(provider: AdAccountProvider) {
  return provider === "google_ads" ? "Google Ads" : "Facebook Ads";
}
