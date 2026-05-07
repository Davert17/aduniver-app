import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { CREATE_ALLOWED_ROLES, EDITABLE_FIELDS_BY_ROLE, type AdType } from "@/lib/ads-permissions";
import { canManageAllAdAccounts, type AdAccountProvider } from "@/lib/ad-accounts";
import { getAccountProviderFromSocialPlatform } from "@/lib/ad-accounts-server";
import type { UserRole } from "@/lib/constants/roles";
import { buildTrackingPath, generateTrackingToken } from "@/lib/tracking";
import {
  SOCIAL_BANNER_MODES,
  SOCIAL_BANNER_PLACEMENT_OPTIONS,
  type SocialBannerPlacementOption,
  SOCIAL_BANNER_PLATFORMS,
  getPlacementOptionsByPlatform,
} from "@/lib/social-banners";
import { Billboard } from "@/models/Billboard";
import { User } from "@/models/User";
import { LandingSiteAd } from "@/models/LandingSiteAd";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";
import { SocialBannerAd } from "@/models/SocialBannerAd";
import { GoogleAdsAccount } from "@/models/GoogleAdsAccount";
import { FacebookAdsAccount } from "@/models/FacebookAdsAccount";

const optionalSocialPlatformSchema = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.enum(SOCIAL_BANNER_PLATFORMS).optional()
);
const optionalPlacementTargetsSchema = z.preprocess((value) => {
  if (value === "" || value === null) {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    return [value];
  }
  return value;
}, z.array(z.enum(SOCIAL_BANNER_PLACEMENT_OPTIONS)).optional());
const optionalAdLinkSchema = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.string().trim().max(2000).optional()
);
const optionalTargetAudienceDescriptionSchema = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.string().trim().max(5000).optional()
);
const optionalAssignedAccountScopeSchema = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.enum(["owner", "technical"]).optional()
);
const optionalAssignedAccountIdSchema = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.string().trim().min(1).optional()
);

const optionalBannerUrlSchema = z.string().trim().max(4_000_000).optional();
const optionalArchiveDataSchema = z.string().trim().max(12_000_000).optional();
const optionalArchiveNameSchema = z.string().trim().max(255).optional();

const socialBannerCreateSchema = z
  .object({
    campaignName: z.string().trim().min(2).max(140),
    bannerMode: z.enum(SOCIAL_BANNER_MODES),
    platform: optionalSocialPlatformSchema,
    placementTargets: optionalPlacementTargetsSchema,
    adLink: optionalAdLinkSchema,
    targetAudienceDescription: optionalTargetAudienceDescriptionSchema,
    assignedAccountScope: optionalAssignedAccountScopeSchema,
    assignedAccountId: optionalAssignedAccountIdSchema,
    bannerUrl: optionalBannerUrlSchema,
    owner: z.string().trim().email().optional(),
    status: z.enum(["Draft", "Review", "Published"]).optional(),
  })
  .superRefine((payload, ctx) => {
    if (payload.bannerMode === "turnkey" && !payload.platform) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["platform"],
        message: "Platform is required for turnkey mode",
      });
    }
    if (payload.bannerMode === "turnkey" && (!payload.placementTargets || payload.placementTargets.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["placementTargets"],
        message: "Placement targets are required",
      });
    }
  });

const socialBannerUpdateSchema = z.object({
  campaignName: z.string().trim().min(2).max(140).optional(),
  bannerMode: z.enum(SOCIAL_BANNER_MODES).optional(),
  platform: optionalSocialPlatformSchema,
  placementTargets: optionalPlacementTargetsSchema,
  adLink: optionalAdLinkSchema,
  targetAudienceDescription: optionalTargetAudienceDescriptionSchema,
  assignedAccountScope: optionalAssignedAccountScopeSchema,
  assignedAccountId: optionalAssignedAccountIdSchema,
  bannerUrl: optionalBannerUrlSchema,
  owner: z.string().trim().email().optional(),
  status: z.enum(["Draft", "Review", "Published"]).optional(),
});

const createSchemas = {
  "landing-sites": z.object({
    projectName: z.string().trim().min(2).max(140),
    domain: z.string().trim().min(3).max(160),
    adLink: optionalAdLinkSchema,
    codeArchiveData: optionalArchiveDataSchema,
    codeArchiveName: optionalArchiveNameSchema,
    owner: z.string().trim().email().optional(),
    budget: z.coerce.number().min(0).max(10_000_000),
    status: z.enum(["Draft", "In Progress", "Published"]).optional(),
  }),
  "outdoor-screens": z.object({
    campaignName: z.string().trim().min(2).max(140),
    billboardId: z.string().trim().min(1),
    city: z.string().trim().min(2).max(80).optional(),
    screenCode: z.string().trim().min(2).max(80).optional(),
    bannerUrl: optionalBannerUrlSchema,
    owner: z.string().trim().email().optional(),
    status: z.enum(["Draft", "Booked", "Live"]).optional(),
  }),
  "social-banners": socialBannerCreateSchema,
} as const;

const updateSchemas = {
  "landing-sites": z.object({
    projectName: z.string().trim().min(2).max(140).optional(),
    domain: z.string().trim().min(3).max(160).optional(),
    adLink: optionalAdLinkSchema,
    codeArchiveData: optionalArchiveDataSchema,
    codeArchiveName: optionalArchiveNameSchema,
    owner: z.string().trim().email().optional(),
    budget: z.coerce.number().min(0).max(10_000_000).optional(),
    status: z.enum(["Draft", "In Progress", "Published"]).optional(),
  }),
  "outdoor-screens": z.object({
    campaignName: z.string().trim().min(2).max(140).optional(),
    billboardId: z.string().trim().min(1).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    screenCode: z.string().trim().min(2).max(80).optional(),
    bannerUrl: optionalBannerUrlSchema,
    owner: z.string().trim().email().optional(),
    status: z.enum(["Draft", "Booked", "Live"]).optional(),
  }),
  "social-banners": socialBannerUpdateSchema,
} as const;

const updateRequestSchema = z.object({
  id: z.string().trim().min(1),
  changes: z.record(z.string(), z.unknown()),
});

export async function POST(request: Request, context: { params: Promise<{ adType: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const isClientRole = session.user.role === "client";

  const adType = await resolveAdType(context.params);
  if (!adType) {
    return NextResponse.json({ message: "Unknown ad type" }, { status: 404 });
  }

  if (!CREATE_ALLOWED_ROLES.has(session.user.role)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }
  if (isClientRole) {
    return NextResponse.json({ message: "Client should create ad requests instead of direct ads" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createSchemas[adType].safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();
  // Owner policy: ad owner must always be a client user, even when admin/manager creates an ad.
  const creatorEmail = (session.user.email || "").toLowerCase();
  const payload: Record<string, unknown> = { ...parsed.data };
  const requestedOwner = typeof parsed.data.owner === "string" ? parsed.data.owner.toLowerCase() : "";
  const ownerEmail = session.user.role === "client" ? creatorEmail : requestedOwner;
  if (!ownerEmail) {
    return NextResponse.json({ message: "Owner client email is required" }, { status: 400 });
  }
  if (!(await isClientEmail(ownerEmail))) {
    return NextResponse.json({ message: "Owner must be an active client account" }, { status: 400 });
  }
  payload.owner = ownerEmail;
  if (isClientRole) {
    payload.status = "Draft";
  }
  if (adType === "social-banners") {
    const socialValidation = validateSocialBannerState(payload);
    if (!socialValidation.success) {
      return NextResponse.json({ message: socialValidation.message }, { status: 400 });
    }
    payload.bannerMode = socialValidation.bannerMode;
    payload.platform = socialValidation.platform;
    payload.placementTargets = socialValidation.placementTargets;
    payload.adLink = socialValidation.adLink;
    payload.targetAudienceDescription = socialValidation.targetAudienceDescription;
    const assignedAccountValidation = await validateAssignedAccountState({
      role: session.user.role,
      userId: session.user.id,
      ownerEmail: String(payload.owner || ""),
      bannerMode: socialValidation.bannerMode,
      platform: socialValidation.platform,
      assignedAccountScope: payload.assignedAccountScope,
      assignedAccountId: payload.assignedAccountId,
      enforceRoleRestrictions: true,
    });
    if (!assignedAccountValidation.success) {
      return NextResponse.json({ message: assignedAccountValidation.message }, { status: 400 });
    }
    payload.assignedAccountScope = assignedAccountValidation.assignedAccountScope;
    payload.assignedAccountProvider = assignedAccountValidation.assignedAccountProvider;
    payload.assignedAccountId = assignedAccountValidation.assignedAccountId;
    payload.assignedAccountLabel = assignedAccountValidation.assignedAccountLabel;
    payload.assignedAccountOwnerEmail = assignedAccountValidation.assignedAccountOwnerEmail;
    const tracking = normalizeTrackingFields({
      adType,
      adLink: payload.adLink,
      currentTrackingToken: "",
    });
    payload.adLink = tracking.adLink;
    payload.trackingToken = tracking.trackingToken;
  }
  if (adType === "landing-sites") {
    const tracking = normalizeTrackingFields({
      adType,
      adLink: payload.adLink,
      currentTrackingToken: "",
    });
    payload.adLink = tracking.adLink;
    payload.trackingToken = tracking.trackingToken;
  }
  if (adType === "outdoor-screens") {
    const billboardId = typeof payload.billboardId === "string" ? payload.billboardId : "";
    if (!isValidObjectId(billboardId)) {
      return NextResponse.json({ message: "Invalid billboard id" }, { status: 400 });
    }
    const billboard = await Billboard.findById(billboardId).lean();
    if (!billboard) {
      return NextResponse.json({ message: "Billboard not found" }, { status: 400 });
    }
    payload.billboardId = billboard._id;
    payload.city = billboard.city;
    payload.screenCode = billboard.code;
  }

  const created = await createAd(adType, payload);
  return NextResponse.json({ row: toRow(adType, created as unknown as Record<string, unknown>, session.user.role) }, { status: 201 });
}

export async function PATCH(request: Request, context: { params: Promise<{ adType: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const adType = await resolveAdType(context.params);
  if (!adType) {
    return NextResponse.json({ message: "Unknown ad type" }, { status: 404 });
  }

  const body = await request.json();
  const parsedRequest = updateRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  const validatedChanges = updateSchemas[adType].safeParse(parsedRequest.data.changes);
  if (!validatedChanges.success) {
    return NextResponse.json({ message: "Invalid fields" }, { status: 400 });
  }

  const allowedFields = new Set(EDITABLE_FIELDS_BY_ROLE[adType][session.user.role]);
  const filteredChanges: Record<string, unknown> = Object.fromEntries(
    Object.entries(validatedChanges.data).filter(([key, value]) => allowedFields.has(key) && value !== undefined)
  );
  const clearableFieldsByType: Record<AdType, string[]> = {
    "landing-sites": ["adLink"],
    "outdoor-screens": [],
    "social-banners": ["platform", "placementTargets", "adLink", "trackingToken", "targetAudienceDescription", "assignedAccountScope", "assignedAccountId"],
  };
  for (const fieldName of clearableFieldsByType[adType]) {
    if (
      allowedFields.has(fieldName) &&
      Object.prototype.hasOwnProperty.call(parsedRequest.data.changes, fieldName) &&
      validatedChanges.data[fieldName as keyof typeof validatedChanges.data] === undefined
    ) {
      filteredChanges[fieldName] = undefined;
    }
  }

  if (Object.keys(filteredChanges).length === 0) {
    return NextResponse.json({ message: "No editable fields for this role" }, { status: 403 });
  }

  await connectToDatabase();
  const existing = await findAdById(adType, parsedRequest.data.id);
  if (!existing) {
    return NextResponse.json({ message: "Record not found" }, { status: 404 });
  }

  // Owner can only point to a client account.
  if (typeof filteredChanges.owner === "string") {
    const ownerEmail = filteredChanges.owner.toLowerCase();
    if (!(await isClientEmail(ownerEmail))) {
      return NextResponse.json({ message: "Owner must be an active client account" }, { status: 400 });
    }
    filteredChanges.owner = ownerEmail;
  }
  if (adType === "social-banners") {
    const existingSocial = existing as unknown as Record<string, unknown>;
    const socialValidation = validateSocialBannerState({ ...existing, ...filteredChanges });
    if (!socialValidation.success) {
      return NextResponse.json({ message: socialValidation.message }, { status: 400 });
    }
    filteredChanges.bannerMode = socialValidation.bannerMode;
    filteredChanges.platform = socialValidation.platform;
    filteredChanges.placementTargets = socialValidation.placementTargets;
    filteredChanges.adLink = socialValidation.adLink;
    filteredChanges.targetAudienceDescription = socialValidation.targetAudienceDescription;
    const isAssignmentTouched =
      "assignedAccountScope" in filteredChanges ||
      "assignedAccountId" in filteredChanges ||
      "owner" in filteredChanges ||
      "platform" in filteredChanges ||
      "bannerMode" in filteredChanges;
    const assignedAccountValidation = await validateAssignedAccountState({
      role: session.user.role,
      userId: session.user.id,
      ownerEmail: String((filteredChanges.owner as string) || existingSocial.owner || ""),
      bannerMode: socialValidation.bannerMode,
      platform: socialValidation.platform,
      assignedAccountScope:
        filteredChanges.assignedAccountScope !== undefined ? filteredChanges.assignedAccountScope : existingSocial.assignedAccountScope,
      assignedAccountId: filteredChanges.assignedAccountId !== undefined ? filteredChanges.assignedAccountId : existingSocial.assignedAccountId,
      enforceRoleRestrictions: isAssignmentTouched,
    });
    if (!assignedAccountValidation.success) {
      return NextResponse.json({ message: assignedAccountValidation.message }, { status: 400 });
    }
    filteredChanges.assignedAccountScope = assignedAccountValidation.assignedAccountScope;
    filteredChanges.assignedAccountProvider = assignedAccountValidation.assignedAccountProvider;
    filteredChanges.assignedAccountId = assignedAccountValidation.assignedAccountId;
    filteredChanges.assignedAccountLabel = assignedAccountValidation.assignedAccountLabel;
    filteredChanges.assignedAccountOwnerEmail = assignedAccountValidation.assignedAccountOwnerEmail;
    const tracking = normalizeTrackingFields({
      adType,
      adLink: filteredChanges.adLink !== undefined ? filteredChanges.adLink : existingSocial.adLink,
      currentTrackingToken: String(existingSocial.trackingToken || ""),
    });
    filteredChanges.adLink = tracking.adLink;
    filteredChanges.trackingToken = tracking.trackingToken;
  }
  if (adType === "landing-sites") {
    const existingLanding = existing as unknown as Record<string, unknown>;
    const tracking = normalizeTrackingFields({
      adType,
      adLink: filteredChanges.adLink !== undefined ? filteredChanges.adLink : existingLanding.adLink,
      currentTrackingToken: String(existingLanding.trackingToken || ""),
    });
    filteredChanges.adLink = tracking.adLink;
    filteredChanges.trackingToken = tracking.trackingToken;
  }
  if (adType === "outdoor-screens" && typeof filteredChanges.billboardId === "string") {
    if (!isValidObjectId(filteredChanges.billboardId)) {
      return NextResponse.json({ message: "Invalid billboard id" }, { status: 400 });
    }
    const billboard = await Billboard.findById(filteredChanges.billboardId).lean();
    if (!billboard) {
      return NextResponse.json({ message: "Billboard not found" }, { status: 400 });
    }
    filteredChanges.billboardId = billboard._id;
    if (allowedFields.has("city")) {
      filteredChanges.city = billboard.city;
    }
    if (allowedFields.has("screenCode")) {
      filteredChanges.screenCode = billboard.code;
    }
  }
  const updated = await updateAd(adType, parsedRequest.data.id, filteredChanges);
  if (!updated) {
    return NextResponse.json({ message: "Record not found" }, { status: 404 });
  }

  return NextResponse.json({ row: toRow(adType, updated as unknown as Record<string, unknown>, session.user.role) });
}

async function resolveAdType(paramsPromise: Promise<{ adType: string }>): Promise<AdType | null> {
  const { adType } = await paramsPromise;
  if (adType === "landing-sites" || adType === "outdoor-screens" || adType === "social-banners") {
    return adType;
  }
  return null;
}

async function createAd(adType: AdType, payload: Record<string, unknown>) {
  if (adType === "landing-sites") {
    const created = await LandingSiteAd.create(payload);
    return created.toObject();
  }
  if (adType === "outdoor-screens") {
    const created = await OutdoorScreenAd.create(payload);
    return created.toObject();
  }
  const created = await SocialBannerAd.create(payload);
  return created.toObject();
}

async function findAdById(adType: AdType, id: string) {
  if (adType === "landing-sites") {
    return LandingSiteAd.findById(id).lean();
  }
  if (adType === "outdoor-screens") {
    return OutdoorScreenAd.findById(id).lean();
  }
  return SocialBannerAd.findById(id).lean();
}

async function updateAd(adType: AdType, id: string, changes: Record<string, unknown>) {
  if (adType === "landing-sites") {
    const setChanges = { ...changes };
    const unsetChanges: Record<string, 1> = {};
    if ("adLink" in changes && changes.adLink === undefined) {
      delete setChanges.adLink;
      unsetChanges.adLink = 1;
    }
    if ("trackingToken" in changes && changes.trackingToken === undefined) {
      delete setChanges.trackingToken;
      unsetChanges.trackingToken = 1;
    }
    const updateQuery: Record<string, unknown> = {};
    if (Object.keys(setChanges).length > 0) {
      updateQuery.$set = setChanges;
    }
    if (Object.keys(unsetChanges).length > 0) {
      updateQuery.$unset = unsetChanges;
    }
    return LandingSiteAd.findByIdAndUpdate(id, updateQuery, { new: true }).lean();
  }
  if (adType === "outdoor-screens") {
    return OutdoorScreenAd.findByIdAndUpdate(id, { $set: changes }, { new: true }).lean();
  }
  const setChanges = { ...changes };
  const unsetChanges: Record<string, 1> = {};
  if ("placementTargets" in changes && changes.placementTargets === undefined) {
    delete setChanges.placementTargets;
    unsetChanges.placementTargets = 1;
  }
  if ("platform" in changes && changes.platform === undefined) {
    delete setChanges.platform;
    unsetChanges.platform = 1;
  }
  if ("adLink" in changes && changes.adLink === undefined) {
    delete setChanges.adLink;
    unsetChanges.adLink = 1;
  }
  if ("targetAudienceDescription" in changes && changes.targetAudienceDescription === undefined) {
    delete setChanges.targetAudienceDescription;
    unsetChanges.targetAudienceDescription = 1;
  }
  if ("trackingToken" in changes && changes.trackingToken === undefined) {
    delete setChanges.trackingToken;
    unsetChanges.trackingToken = 1;
  }
  if ("assignedAccountScope" in changes && changes.assignedAccountScope === undefined) {
    delete setChanges.assignedAccountScope;
    unsetChanges.assignedAccountScope = 1;
  }
  if ("assignedAccountProvider" in changes && changes.assignedAccountProvider === undefined) {
    delete setChanges.assignedAccountProvider;
    unsetChanges.assignedAccountProvider = 1;
  }
  if ("assignedAccountId" in changes && changes.assignedAccountId === undefined) {
    delete setChanges.assignedAccountId;
    unsetChanges.assignedAccountId = 1;
  }
  if ("assignedAccountLabel" in changes && changes.assignedAccountLabel === undefined) {
    delete setChanges.assignedAccountLabel;
    unsetChanges.assignedAccountLabel = 1;
  }
  if ("assignedAccountOwnerEmail" in changes && changes.assignedAccountOwnerEmail === undefined) {
    delete setChanges.assignedAccountOwnerEmail;
    unsetChanges.assignedAccountOwnerEmail = 1;
  }

  const updateQuery: Record<string, unknown> = {};
  if (Object.keys(setChanges).length > 0) {
    updateQuery.$set = setChanges;
  }
  if (Object.keys(unsetChanges).length > 0) {
    updateQuery.$unset = unsetChanges;
  }

  return SocialBannerAd.findByIdAndUpdate(id, updateQuery, { new: true }).lean();
}

function validateSocialBannerState(record: Record<string, unknown>) {
  const platform = typeof record.platform === "string" && record.platform.length > 0 ? record.platform : undefined;
  const bannerMode: "turnkey" | "self_host" =
    record.bannerMode === "turnkey" || (!record.bannerMode && platform) ? "turnkey" : "self_host";
  const rawPlacementTargets = Array.isArray(record.placementTargets) ? record.placementTargets : [];
  const placementTargets = rawPlacementTargets.filter(
    (target): target is SocialBannerPlacementOption =>
      typeof target === "string" && SOCIAL_BANNER_PLACEMENT_OPTIONS.includes(target as SocialBannerPlacementOption)
  );
  const adLink = typeof record.adLink === "string" && record.adLink.trim().length > 0 ? record.adLink.trim() : undefined;
  const targetAudienceDescription =
    typeof record.targetAudienceDescription === "string" && record.targetAudienceDescription.trim().length > 0
      ? record.targetAudienceDescription.trim()
      : undefined;

  if (bannerMode === "turnkey" && !platform) {
    return {
      success: false as const,
      message: "Для режиму \"Під ключ\" оберіть платформу.",
    };
  }

  const availablePlacementOptions = getPlacementOptionsByPlatform(platform);
  const normalizedPlacementTargets = Array.from(
    new Set(placementTargets.filter((target) => availablePlacementOptions.includes(target)))
  );

  if (bannerMode === "turnkey" && normalizedPlacementTargets.length === 0) {
    return {
      success: false as const,
      message: "Оберіть хоча б один пункт у полі \"Розмістити на\".",
    };
  }

  return {
    success: true as const,
    bannerMode,
    platform: bannerMode === "turnkey" ? platform : undefined,
    placementTargets: bannerMode === "turnkey" ? normalizedPlacementTargets : undefined,
    adLink: bannerMode === "turnkey" ? adLink : undefined,
    targetAudienceDescription: bannerMode === "turnkey" ? targetAudienceDescription : undefined,
  };
}

async function validateAssignedAccountState({
  role,
  userId,
  ownerEmail,
  bannerMode,
  platform,
  assignedAccountScope,
  assignedAccountId,
  enforceRoleRestrictions,
}: {
  role: UserRole;
  userId: string;
  ownerEmail: string;
  bannerMode: "self_host" | "turnkey";
  platform: string | undefined;
  assignedAccountScope: unknown;
  assignedAccountId: unknown;
  enforceRoleRestrictions: boolean;
}) {
  if (bannerMode === "self_host") {
    return {
      success: true as const,
      assignedAccountScope: undefined,
      assignedAccountProvider: undefined,
      assignedAccountId: undefined,
      assignedAccountLabel: undefined,
      assignedAccountOwnerEmail: undefined,
    };
  }

  const accountProvider = getAccountProviderFromSocialPlatform(platform) as AdAccountProvider | null;
  if (!accountProvider) {
    return { success: false as const, message: "Для режиму \"Під ключ\" оберіть платформу." };
  }

  const normalizedAccountId = typeof assignedAccountId === "string" && assignedAccountId.trim().length > 0 ? assignedAccountId.trim() : undefined;
  if (!normalizedAccountId) {
    return {
      success: true as const,
      assignedAccountScope: undefined,
      assignedAccountProvider: undefined,
      assignedAccountId: undefined,
      assignedAccountLabel: undefined,
      assignedAccountOwnerEmail: undefined,
    };
  }

  if (!isValidObjectId(normalizedAccountId)) {
    return { success: false as const, message: "Некоректний акаунт для призначення." };
  }

  const normalizedScope = assignedAccountScope === "technical" ? "technical" : "owner";
  if (normalizedScope === "technical" && enforceRoleRestrictions && !canManageAllAdAccounts(role)) {
    return { success: false as const, message: "Технічний акаунт може призначити лише адмін або менеджер." };
  }

  const account =
    accountProvider === "google_ads"
      ? await GoogleAdsAccount.findById(normalizedAccountId).lean()
      : await FacebookAdsAccount.findById(normalizedAccountId).lean();
  if (!account) {
    return { success: false as const, message: "Акаунт для призначення не знайдено." };
  }

  const isManagerRole = canManageAllAdAccounts(role);
  if (!isManagerRole && enforceRoleRestrictions) {
    if (account.ownerUserId.toString() !== userId || account.createdByUserId.toString() !== userId || account.isTechnical) {
      return { success: false as const, message: "Замовник може призначати лише свої акаунти." };
    }
  } else if (isManagerRole && normalizedScope === "owner" && account.ownerEmail.toLowerCase() !== ownerEmail.toLowerCase()) {
    return { success: false as const, message: "У режимі акаунту замовника можна обирати лише акаунти власника реклами." };
  } else if (isManagerRole && normalizedScope === "technical" && !account.isTechnical) {
    return { success: false as const, message: "Оберіть технічний акаунт для цього режиму." };
  }

  const accountExternalId =
    accountProvider === "google_ads"
      ? (account as { customerId: string }).customerId
      : (account as { adAccountId: string }).adAccountId;
  return {
    success: true as const,
    assignedAccountScope: normalizedScope,
    assignedAccountProvider: accountProvider,
    assignedAccountId: account._id.toString(),
    assignedAccountLabel: `${account.accountName} (${accountExternalId})`,
    assignedAccountOwnerEmail: account.ownerEmail,
  };
}

async function isClientEmail(email: string) {
  const account = await User.findOne({ email: email.toLowerCase(), role: "client", isActive: true }).lean();
  return Boolean(account);
}

function toRow(adType: AdType, record: Record<string, unknown>, role?: string) {
  const rowId =
    typeof record._id === "object" && record._id && "toString" in record._id
      ? (record._id as { toString: () => string }).toString()
      : String(record._id);

  if (adType === "landing-sites") {
    return {
      id: rowId,
      projectName: String(record.projectName || ""),
      domain: String(record.domain || ""),
      adLink: String(record.adLink || ""),
      trackingToken: String(record.trackingToken || ""),
      trackingLink: String(record.trackingToken ? buildTrackingPath(String(record.trackingToken)) : ""),
      codeArchiveData: String(record.codeArchiveData || ""),
      codeArchiveName: String(record.codeArchiveName || ""),
      owner: String(record.owner || ""),
      budget: Number(record.budget || 0),
      status: String(record.status || "Draft"),
    };
  }

  if (adType === "outdoor-screens") {
    return {
      id: rowId,
      campaignName: String(record.campaignName || ""),
      billboardId: toIdString(record.billboardId),
      city: String(record.city || ""),
      screenCode: String(record.screenCode || ""),
      bannerUrl: String(record.bannerUrl || ""),
      owner: String(record.owner || ""),
      status: String(record.status || "Draft"),
    };
  }

  return {
    id: rowId,
    campaignName: String(record.campaignName || ""),
    bannerMode: String(record.bannerMode || "self_host"),
    platform: String(record.platform || ""),
    placementTargets: Array.isArray(record.placementTargets)
      ? record.placementTargets.filter((target): target is string => typeof target === "string")
      : [],
    adLink: String(record.adLink || ""),
    trackingToken: String(record.trackingToken || ""),
    trackingLink: String(record.trackingToken ? buildTrackingPath(String(record.trackingToken)) : ""),
    targetAudienceDescription: String(record.targetAudienceDescription || ""),
    assignedAccountScope: formatAssignedAccountScopeForRole(record, role),
    assignedAccountProvider: String(record.assignedAccountProvider || ""),
    assignedAccountId: String(record.assignedAccountId || ""),
    assignedAccountLabel: formatAssignedAccountLabelForRole(record, role),
    bannerUrl: String(record.bannerUrl || ""),
    owner: String(record.owner || ""),
    status: String(record.status || "Draft"),
  };
}

function toIdString(value: unknown) {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "object" && value && "toString" in value) {
    return (value as { toString: () => string }).toString();
  }
  return "";
}

function formatAssignedAccountScopeForRole(record: Record<string, unknown>, role?: string) {
  if (record.assignedAccountScope === "technical" && role === "client") {
    return "technical";
  }
  return String(record.assignedAccountScope || "");
}

function formatAssignedAccountLabelForRole(record: Record<string, unknown>, role?: string) {
  if (record.assignedAccountScope === "technical" && role === "client") {
    return "Технічний";
  }
  return String(record.assignedAccountLabel || "");
}

function normalizeTrackingFields({
  adType,
  adLink,
  currentTrackingToken,
}: {
  adType: "landing-sites" | "social-banners";
  adLink: unknown;
  currentTrackingToken: string;
}) {
  const normalizedAdLink = typeof adLink === "string" && adLink.trim().length > 0 ? adLink.trim() : undefined;
  if (!normalizedAdLink) {
    return {
      adLink: undefined,
      trackingToken: undefined,
    };
  }

  return {
    adLink: normalizedAdLink,
    trackingToken: currentTrackingToken || generateTrackingToken(adType === "landing-sites" ? "landing" : "social"),
  };
}
