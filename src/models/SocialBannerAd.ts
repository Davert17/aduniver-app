import { Model, Schema, model, models } from "mongoose";
import {
  SOCIAL_BANNER_PLACEMENT_OPTIONS,
  type SocialBannerPlacementOption,
  getPlacementOptionsByPlatform,
  SOCIAL_BANNER_MODES,
  type SocialBannerMode,
  SOCIAL_BANNER_PLATFORMS,
  type SocialBannerPlatform,
} from "@/lib/social-banners";
import { AD_ACCOUNT_PROVIDERS, type AdAccountProvider } from "@/lib/ad-accounts";

export interface ISocialBannerAd {
  campaignName: string;
  bannerMode: SocialBannerMode;
  platform?: SocialBannerPlatform;
  placementTargets?: SocialBannerPlacementOption[];
  adLink?: string;
  trackingToken?: string;
  targetAudienceDescription?: string;
  assignedAccountScope?: "owner" | "technical";
  assignedAccountProvider?: AdAccountProvider;
  assignedAccountId?: string;
  assignedAccountLabel?: string;
  assignedAccountOwnerEmail?: string;
  bannerUrl?: string;
  owner: string;
  status: "Draft" | "Review" | "Published";
  createdAt: Date;
  updatedAt: Date;
}

type SocialBannerAdModel = Model<ISocialBannerAd>;

const socialBannerAdSchema = new Schema<ISocialBannerAd, SocialBannerAdModel>(
  {
    campaignName: { type: String, required: true, trim: true },
    bannerMode: { type: String, required: true, trim: true, enum: SOCIAL_BANNER_MODES, default: "self_host" },
    platform: { type: String, trim: true, enum: SOCIAL_BANNER_PLATFORMS },
    placementTargets: [{ type: String, trim: true, enum: SOCIAL_BANNER_PLACEMENT_OPTIONS }],
    adLink: { type: String, trim: true },
    trackingToken: { type: String, trim: true, unique: true, sparse: true, index: true },
    targetAudienceDescription: { type: String, trim: true, maxlength: 5000 },
    assignedAccountScope: { type: String, trim: true, enum: ["owner", "technical"] },
    assignedAccountProvider: { type: String, trim: true, enum: AD_ACCOUNT_PROVIDERS },
    assignedAccountId: { type: String, trim: true },
    assignedAccountLabel: { type: String, trim: true },
    assignedAccountOwnerEmail: { type: String, trim: true, lowercase: true },
    bannerUrl: { type: String, trim: true },
    owner: { type: String, required: true, trim: true },
    status: { type: String, enum: ["Draft", "Review", "Published"], default: "Draft" },
  },
  { timestamps: true }
);

socialBannerAdSchema.pre("validate", function enforceBannerModeRules() {
  if (this.bannerMode === "turnkey" && !this.platform) {
    this.invalidate("platform", "Platform is required for turnkey mode");
  }

  if (this.bannerMode === "self_host") {
    this.platform = undefined;
    this.placementTargets = undefined;
    this.adLink = undefined;
    this.trackingToken = undefined;
    this.targetAudienceDescription = undefined;
    this.assignedAccountScope = undefined;
    this.assignedAccountProvider = undefined;
    this.assignedAccountId = undefined;
    this.assignedAccountLabel = undefined;
    this.assignedAccountOwnerEmail = undefined;
    return;
  }

  const availablePlacementOptions = getPlacementOptionsByPlatform(this.platform);
  const normalizedPlacementTargets = Array.from(
    new Set((this.placementTargets || []).filter((target) => availablePlacementOptions.includes(target)))
  );

  if (normalizedPlacementTargets.length === 0) {
    this.invalidate("placementTargets", "At least one placement target is required for turnkey mode");
    return;
  }

  this.placementTargets = normalizedPlacementTargets;

  if (!this.assignedAccountId) {
    this.assignedAccountScope = undefined;
    this.assignedAccountProvider = undefined;
    this.assignedAccountLabel = undefined;
    this.assignedAccountOwnerEmail = undefined;
  }
});

const cachedSocialBannerAdModel = models.SocialBannerAd as SocialBannerAdModel | undefined;
if (
  cachedSocialBannerAdModel &&
  (
    !cachedSocialBannerAdModel.schema.path("bannerUrl") ||
    !cachedSocialBannerAdModel.schema.path("bannerMode") ||
    !cachedSocialBannerAdModel.schema.path("placementTargets") ||
    !cachedSocialBannerAdModel.schema.path("trackingToken") ||
    !cachedSocialBannerAdModel.schema.path("assignedAccountId")
  )
) {
  delete models.SocialBannerAd;
}

export const SocialBannerAd =
  (models.SocialBannerAd as SocialBannerAdModel) ||
  model<ISocialBannerAd, SocialBannerAdModel>("SocialBannerAd", socialBannerAdSchema);
