export const SOCIAL_BANNER_PLATFORMS = ["facebook", "google_ads"] as const;

export type SocialBannerPlatform = (typeof SOCIAL_BANNER_PLATFORMS)[number];

export const SOCIAL_BANNER_MODES = ["self_host", "turnkey"] as const;

export type SocialBannerMode = (typeof SOCIAL_BANNER_MODES)[number];

export const FACEBOOK_PLACEMENTS = ["facebook", "instagram"] as const;

export const GOOGLE_ADS_PLACEMENTS = ["youtube", "sites"] as const;

export const SOCIAL_BANNER_PLACEMENT_OPTIONS = [...FACEBOOK_PLACEMENTS, ...GOOGLE_ADS_PLACEMENTS] as const;

export type SocialBannerPlacementOption = (typeof SOCIAL_BANNER_PLACEMENT_OPTIONS)[number];

export const SOCIAL_BANNER_MODE_LABELS: Record<SocialBannerMode, string> = {
  self_host: "Self-host",
  turnkey: "Під ключ",
};

export const SOCIAL_BANNER_PLATFORM_LABELS: Record<SocialBannerPlatform, string> = {
  facebook: "Facebook",
  google_ads: "Google Ads",
};

export const SOCIAL_BANNER_PLACEMENT_LABELS: Record<SocialBannerPlacementOption, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  youtube: "YouTube",
  sites: "Сайти",
};

export function getPlacementOptionsByPlatform(platform: unknown): SocialBannerPlacementOption[] {
  if (platform === "facebook") {
    return [...FACEBOOK_PLACEMENTS];
  }
  if (platform === "google_ads") {
    return [...GOOGLE_ADS_PLACEMENTS];
  }
  return [];
}
