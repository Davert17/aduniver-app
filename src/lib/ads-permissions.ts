import type { UserRole } from "@/lib/constants/roles";

export type AdType = "landing-sites" | "outdoor-screens" | "social-banners";

export const CREATE_ALLOWED_ROLES = new Set<UserRole>(["admin", "client", "manager"]);

export const EDITABLE_FIELDS_BY_ROLE: Record<AdType, Record<UserRole, string[]>> = {
  "landing-sites": {
    admin: ["projectName", "domain", "adLink", "codeArchiveData", "codeArchiveName", "owner", "budget", "status"],
    manager: ["projectName", "domain", "adLink", "codeArchiveData", "codeArchiveName", "owner", "budget", "status"],
    client: ["projectName", "domain", "adLink", "budget"],
    developer: ["domain", "codeArchiveData", "codeArchiveName", "status"],
    designer: ["status"],
  },
  "outdoor-screens": {
    admin: ["campaignName", "billboardId", "city", "screenCode", "bannerUrl", "owner", "status"],
    manager: ["campaignName", "billboardId", "city", "screenCode", "bannerUrl", "owner", "status"],
    client: ["campaignName", "city"],
    developer: ["screenCode", "bannerUrl", "status"],
    designer: ["bannerUrl", "status"],
  },
  "social-banners": {
    admin: ["campaignName", "bannerMode", "platform", "placementTargets", "adLink", "targetAudienceDescription", "assignedAccountScope", "assignedAccountId", "bannerUrl", "owner", "status"],
    manager: ["campaignName", "bannerMode", "platform", "placementTargets", "adLink", "targetAudienceDescription", "assignedAccountScope", "assignedAccountId", "bannerUrl", "owner", "status"],
    client: ["campaignName", "bannerMode", "platform", "placementTargets", "adLink", "targetAudienceDescription", "assignedAccountScope", "assignedAccountId"],
    developer: ["bannerUrl", "status"],
    designer: ["bannerUrl", "status"],
  },
};

export const ADS_PAGE_BG = "linear-gradient(145deg, #f8fbff 0%, #eef6ff 45%, #e8f2ff 100%)";
