import { Model, Schema, Types, model, models } from "mongoose";
import type { AdType } from "@/lib/ads-permissions";
import { REQUEST_STATUSES, type RequestAssigneeRole, type RequestStatus } from "@/lib/ad-requests";
import type { SocialBannerMode, SocialBannerPlacementOption } from "@/lib/social-banners";
import type { AdAccountProvider } from "@/lib/ad-accounts";

export interface IAdRequestPayload {
  projectName?: string;
  domain?: string;
  budget?: number;
  codeArchiveData?: string;
  codeArchiveName?: string;
  campaignName?: string;
  city?: string;
  screenCode?: string;
  bannerMode?: SocialBannerMode;
  platform?: string;
  placementTargets?: SocialBannerPlacementOption[];
  adLink?: string;
  targetAudienceDescription?: string;
  assignedAccountScope?: "owner" | "technical";
  assignedAccountProvider?: AdAccountProvider;
  assignedAccountId?: string;
  assignedAccountLabel?: string;
  assignedAccountOwnerEmail?: string;
  bannerUrl?: string;
  aiBrief?: string;
  aiLandingImageMode?: "svg" | "generated_images";
  aiRevisionPrompt?: string;
  aiRevisionUsed?: boolean;
  aiGeneratedAt?: Date;
  aiGeneratorModel?: string;
  aiIsGenerated?: boolean;
}

export interface IAdRequest {
  adType: AdType;
  ownerUserId: Types.ObjectId;
  ownerEmail: string;
  description: string;
  status: RequestStatus;
  assigneeUserId?: Types.ObjectId;
  assigneeEmail?: string;
  assigneeRole?: RequestAssigneeRole;
  payload: IAdRequestPayload;
  createdAdId?: string;
  createdAt: Date;
  updatedAt: Date;
}

type AdRequestModel = Model<IAdRequest>;

const adRequestPayloadSchema = new Schema<IAdRequestPayload>(
  {
    projectName: { type: String, trim: true },
    domain: { type: String, trim: true },
    budget: { type: Number, min: 0 },
    codeArchiveData: { type: String, trim: true },
    codeArchiveName: { type: String, trim: true },
    campaignName: { type: String, trim: true },
    city: { type: String, trim: true },
    screenCode: { type: String, trim: true },
    bannerMode: { type: String, trim: true, enum: ["self_host", "turnkey"] },
    platform: { type: String, trim: true },
    placementTargets: [{ type: String, trim: true, enum: ["facebook", "instagram", "youtube", "sites"] }],
    adLink: { type: String, trim: true },
    targetAudienceDescription: { type: String, trim: true, maxlength: 5000 },
    assignedAccountScope: { type: String, trim: true, enum: ["owner", "technical"] },
    assignedAccountProvider: { type: String, trim: true, enum: ["google_ads", "facebook"] },
    assignedAccountId: { type: String, trim: true },
    assignedAccountLabel: { type: String, trim: true },
    assignedAccountOwnerEmail: { type: String, trim: true, lowercase: true },
    bannerUrl: { type: String, trim: true },
    aiBrief: { type: String, trim: true, maxlength: 8000 },
    aiLandingImageMode: { type: String, trim: true, enum: ["svg", "generated_images"] },
    aiRevisionPrompt: { type: String, trim: true, maxlength: 8000 },
    aiRevisionUsed: { type: Boolean, default: false },
    aiGeneratedAt: { type: Date },
    aiGeneratorModel: { type: String, trim: true, maxlength: 120 },
    aiIsGenerated: { type: Boolean, default: false },
  },
  { _id: false }
);

const adRequestSchema = new Schema<IAdRequest, AdRequestModel>(
  {
    adType: { type: String, enum: ["landing-sites", "outdoor-screens", "social-banners"], required: true },
    ownerUserId: { type: Schema.Types.ObjectId, required: true, ref: "User", index: true },
    ownerEmail: { type: String, required: true, trim: true, lowercase: true, index: true },
    description: { type: String, required: true, trim: true, minlength: 5, maxlength: 2000 },
    status: { type: String, enum: REQUEST_STATUSES, default: "pending_review", index: true },
    assigneeUserId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    assigneeEmail: { type: String, trim: true, lowercase: true },
    assigneeRole: { type: String, enum: ["developer", "designer", "manager"] },
    payload: { type: adRequestPayloadSchema, required: true },
    createdAdId: { type: String, trim: true },
  },
  { timestamps: true }
);

adRequestSchema.index({ adType: 1, updatedAt: -1 });

export const AdRequest = (models.AdRequest as AdRequestModel) || model<IAdRequest, AdRequestModel>("AdRequest", adRequestSchema);
