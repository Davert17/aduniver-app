import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { type AdType } from "@/lib/ads-permissions";
import { canManageAllAdAccounts, type AdAccountProvider } from "@/lib/ad-accounts";
import { getAccountProviderFromSocialPlatform } from "@/lib/ad-accounts-server";
import type { UserRole } from "@/lib/constants/roles";
import { generateTrackingToken } from "@/lib/tracking";
import {
  SOCIAL_BANNER_MODES,
  SOCIAL_BANNER_PLACEMENT_OPTIONS,
  type SocialBannerPlacementOption,
  SOCIAL_BANNER_PLATFORMS,
  getPlacementOptionsByPlatform,
} from "@/lib/social-banners";
import {
  REQUEST_ASSIGNEE_ROLES,
  REQUEST_STATUSES,
  canAssignRequest,
  canEditRequestByRole,
  type RequestAssigneeRole,
} from "@/lib/ad-requests";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/User";
import { AdRequest } from "@/models/AdRequest";
import { Billboard } from "@/models/Billboard";
import { LandingSiteAd } from "@/models/LandingSiteAd";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";
import { SocialBannerAd } from "@/models/SocialBannerAd";
import { GoogleAdsAccount } from "@/models/GoogleAdsAccount";
import { FacebookAdsAccount } from "@/models/FacebookAdsAccount";

const optionalTrimmedText = (max: number) =>
  z.preprocess((value) => (value === "" || value === null ? undefined : value), z.string().trim().max(max).optional());
const optionalLandingAdLinkSchema = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.string().trim().max(2000).optional()
);

const landingPayloadSchema = z.object({
  projectName: z.string().trim().min(2).max(140),
  domain: z.string().trim().min(3).max(160),
  adLink: optionalLandingAdLinkSchema,
  budget: z.coerce.number().min(0).max(10_000_000),
  codeArchiveData: z.string().trim().max(12_000_000).optional(),
  codeArchiveName: z.string().trim().max(255).optional(),
});

const optionalBannerUrlSchema = z.string().trim().max(4_000_000).optional();

const outdoorPayloadSchema = z.object({
  campaignName: z.string().trim().min(2).max(140),
  city: z.string().trim().min(2).max(80),
  screenCode: z.string().trim().min(2).max(80),
  bannerUrl: optionalBannerUrlSchema,
});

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
const optionalAssignedAccountProviderSchema = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.enum(["google_ads", "facebook"]).optional()
);
const optionalAssignedAccountLabelSchema = optionalTrimmedText(240);
const optionalAssignedAccountOwnerEmailSchema = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.string().trim().email().optional()
);

const socialPayloadSchema = z
  .object({
    campaignName: z.string().trim().min(2).max(140),
    bannerMode: z.enum(SOCIAL_BANNER_MODES),
    platform: optionalSocialPlatformSchema,
    placementTargets: optionalPlacementTargetsSchema,
    adLink: optionalAdLinkSchema,
    targetAudienceDescription: optionalTargetAudienceDescriptionSchema,
    assignedAccountScope: optionalAssignedAccountScopeSchema,
    assignedAccountProvider: optionalAssignedAccountProviderSchema,
    assignedAccountId: optionalAssignedAccountIdSchema,
    assignedAccountLabel: optionalAssignedAccountLabelSchema,
    assignedAccountOwnerEmail: optionalAssignedAccountOwnerEmailSchema,
    bannerUrl: optionalBannerUrlSchema,
  })
  .superRefine((payload, ctx) => {
    if (payload.bannerMode === "turnkey" && !payload.platform) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["platform"],
        message: "Platform is required",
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

const createRequestSchema = z.discriminatedUnion("adType", [
  z.object({
    adType: z.literal("landing-sites"),
    description: z.string().trim().min(5).max(2000),
    data: landingPayloadSchema,
  }),
  z.object({
    adType: z.literal("outdoor-screens"),
    description: z.string().trim().min(5).max(2000),
    data: outdoorPayloadSchema,
  }),
  z.object({
    adType: z.literal("social-banners"),
    description: z.string().trim().min(5).max(2000),
    data: socialPayloadSchema,
  }),
]);

const baseUpdateSchema = z.object({
  description: z.string().trim().min(5).max(2000).optional(),
  status: z.enum(REQUEST_STATUSES).optional(),
  assigneeEmail: z.string().trim().email().optional(),
});

const updateByTypeSchemas = {
  "landing-sites": baseUpdateSchema.extend({
    projectName: z.string().trim().min(2).max(140).optional(),
    domain: z.string().trim().min(3).max(160).optional(),
    adLink: optionalAdLinkSchema,
    budget: z.coerce.number().min(0).max(10_000_000).optional(),
    codeArchiveData: z.string().trim().max(12_000_000).optional(),
    codeArchiveName: z.string().trim().max(255).optional(),
  }),
  "outdoor-screens": baseUpdateSchema.extend({
    campaignName: z.string().trim().min(2).max(140).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    screenCode: z.string().trim().min(2).max(80).optional(),
    bannerUrl: optionalBannerUrlSchema,
  }),
  "social-banners": baseUpdateSchema.extend({
    campaignName: z.string().trim().min(2).max(140).optional(),
    bannerMode: z.enum(SOCIAL_BANNER_MODES).optional(),
    platform: optionalSocialPlatformSchema,
    placementTargets: optionalPlacementTargetsSchema,
    adLink: optionalAdLinkSchema,
    targetAudienceDescription: optionalTargetAudienceDescriptionSchema,
    assignedAccountScope: optionalAssignedAccountScopeSchema,
    assignedAccountId: optionalAssignedAccountIdSchema,
    bannerUrl: optionalBannerUrlSchema,
  }),
} as const;

const adFieldNamesByType: Record<AdType, string[]> = {
  "landing-sites": ["projectName", "domain", "adLink", "budget", "codeArchiveData", "codeArchiveName"],
  "outdoor-screens": ["campaignName", "city", "screenCode", "bannerUrl"],
  "social-banners": [
    "campaignName",
    "bannerMode",
    "platform",
    "placementTargets",
    "adLink",
    "targetAudienceDescription",
    "assignedAccountScope",
    "assignedAccountId",
    "bannerUrl",
  ],
};

const updateRequestSchema = z.object({
  id: z.string().trim().min(1),
  changes: z.record(z.string(), z.unknown()),
});

type LeanRequestRecord = {
  _id: Types.ObjectId;
  adType: AdType;
  ownerUserId: Types.ObjectId;
  ownerEmail: string;
  description: string;
  status: (typeof REQUEST_STATUSES)[number];
  assigneeUserId?: Types.ObjectId;
  assigneeEmail?: string;
  assigneeRole?: RequestAssigneeRole;
  payload: Record<string, unknown>;
  createdAdId?: string;
  createdAt: Date;
  updatedAt: Date;
};

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  await connectToDatabase();
  const query = session.user.role === "client" ? { ownerUserId: session.user.id } : {};
  const requests = (await AdRequest.find(query).sort({ createdAt: -1 }).lean()) as unknown as LeanRequestRecord[];
  return NextResponse.json({ rows: requests.map((request) => toRequestDto(request, session.user.role)) });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role || !session.user.email) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "client") {
    return NextResponse.json({ message: "Only client can create a request" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  const nextPayload =
    parsed.data.adType === "social-banners"
      ? await normalizeSocialPayload(parsed.data.data, {
          role: session.user.role,
          userId: session.user.id,
          ownerEmail: session.user.email.toLowerCase(),
          enforceRoleRestrictions: true,
        })
      : parsed.data.adType === "landing-sites"
      ? normalizeLandingPayload(parsed.data.data)
      : parsed.data.data;
  if ("success" in nextPayload && !nextPayload.success) {
    return NextResponse.json({ message: nextPayload.message }, { status: 400 });
  }

  await connectToDatabase();
  const created = await AdRequest.create({
    adType: parsed.data.adType,
    ownerUserId: session.user.id,
    ownerEmail: session.user.email.toLowerCase(),
    description: parsed.data.description,
    status: "pending_review",
    payload: "success" in nextPayload ? nextPayload.payload : nextPayload,
  });

  return NextResponse.json({ request: toRequestDto(created.toObject() as unknown as LeanRequestRecord, session.user.role) }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsedRequest = updateRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();

  const existing = (await AdRequest.findById(parsedRequest.data.id).lean()) as LeanRequestRecord | null;
  if (!existing) {
    return NextResponse.json({ message: "Request not found" }, { status: 404 });
  }

  if (session.user.role === "client" && existing.ownerUserId.toString() !== session.user.id) {
    return NextResponse.json({ message: "Request not found" }, { status: 404 });
  }

  const isAssignee = existing.assigneeUserId?.toString() === session.user.id;
  const canEdit = (canEditRequestByRole(session.user.role) && isAssignee) || canAssignRequest(session.user.role);
  if (!canEdit) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const parsedChanges = updateByTypeSchemas[existing.adType].safeParse(parsedRequest.data.changes);
  if (!parsedChanges.success) {
    return NextResponse.json({ message: "Invalid fields" }, { status: 400 });
  }

  const adFieldNames = adFieldNamesByType[existing.adType];
  const allowedFieldNames = canAssignRequest(session.user.role)
    ? new Set([...adFieldNames, "description", "status", "assigneeEmail"])
    : new Set([...adFieldNames, "description", "status"]);

  const incomingChanges = Object.fromEntries(
    Object.entries(parsedChanges.data).filter(([key, value]) => allowedFieldNames.has(key) && value !== undefined)
  );
  const clearableFieldsByType: Record<AdType, string[]> = {
    "landing-sites": ["adLink"],
    "outdoor-screens": [],
    "social-banners": [
      "platform",
      "placementTargets",
      "adLink",
      "targetAudienceDescription",
      "assignedAccountScope",
      "assignedAccountProvider",
      "assignedAccountId",
      "assignedAccountLabel",
      "assignedAccountOwnerEmail",
    ],
  };
  for (const fieldName of clearableFieldsByType[existing.adType]) {
    if (
      allowedFieldNames.has(fieldName) &&
      Object.prototype.hasOwnProperty.call(parsedRequest.data.changes, fieldName) &&
      parsedChanges.data[fieldName as keyof typeof parsedChanges.data] === undefined
    ) {
      incomingChanges[fieldName] = undefined;
    }
  }
  if (Object.keys(incomingChanges).length === 0) {
    return NextResponse.json({ message: "No editable fields for this role" }, { status: 403 });
  }

  const nextPayload = { ...(existing.payload || {}) } as Record<string, unknown>;
  for (const fieldName of adFieldNames) {
    if (fieldName in incomingChanges) {
      nextPayload[fieldName] = incomingChanges[fieldName];
    }
  }

  if (existing.adType === "social-banners") {
    const isAssignmentTouched =
      "assignedAccountScope" in incomingChanges ||
      "assignedAccountId" in incomingChanges ||
      "platform" in incomingChanges ||
      "bannerMode" in incomingChanges;
    const socialValidation = await normalizeSocialPayload(nextPayload, {
      role: session.user.role,
      userId: session.user.id,
      ownerEmail: existing.ownerEmail,
      enforceRoleRestrictions: isAssignmentTouched,
    });
    if (!socialValidation.success) {
      return NextResponse.json({ message: socialValidation.message }, { status: 400 });
    }
    nextPayload.bannerMode = socialValidation.payload.bannerMode;
    nextPayload.platform = socialValidation.payload.platform;
    nextPayload.placementTargets = socialValidation.payload.placementTargets;
    nextPayload.adLink = socialValidation.payload.adLink;
    nextPayload.targetAudienceDescription = socialValidation.payload.targetAudienceDescription;
    nextPayload.assignedAccountScope = socialValidation.payload.assignedAccountScope;
    nextPayload.assignedAccountProvider = socialValidation.payload.assignedAccountProvider;
    nextPayload.assignedAccountId = socialValidation.payload.assignedAccountId;
    nextPayload.assignedAccountLabel = socialValidation.payload.assignedAccountLabel;
    nextPayload.assignedAccountOwnerEmail = socialValidation.payload.assignedAccountOwnerEmail;
  }
  if (existing.adType === "landing-sites") {
    const normalizedLandingPayload = normalizeLandingPayload(nextPayload);
    nextPayload.adLink = normalizedLandingPayload.adLink;
  }

  const nextStatus = typeof incomingChanges.status === "string" ? incomingChanges.status : existing.status;
  if (nextStatus === "ready" && !existing.createdAdId) {
    const validationResult = validatePayloadForReady(existing.adType, nextPayload);
    if (!validationResult.success) {
      return NextResponse.json({ message: validationResult.message }, { status: 400 });
    }
  }

  const setPayload: Record<string, unknown> = {};
  if (typeof incomingChanges.description === "string") {
    setPayload.description = incomingChanges.description;
  }
  if (typeof incomingChanges.status === "string") {
    setPayload.status = incomingChanges.status;
  }

  if ("assigneeEmail" in incomingChanges && canAssignRequest(session.user.role)) {
    const assigneeEmail = String(incomingChanges.assigneeEmail).toLowerCase();
    const assignee = await User.findOne({
      email: assigneeEmail,
      role: { $in: REQUEST_ASSIGNEE_ROLES },
      isActive: true,
    }).lean();
    if (!assignee) {
      return NextResponse.json({ message: "Assignee must be an active developer, designer or manager" }, { status: 400 });
    }
    setPayload.assigneeUserId = assignee._id;
    setPayload.assigneeEmail = assignee.email;
    setPayload.assigneeRole = assignee.role;
  }

  const hasPayloadChanges = adFieldNames.some((fieldName) => fieldName in incomingChanges);
  if (hasPayloadChanges) {
    setPayload.payload = nextPayload;
  }

  let updated = (await AdRequest.findByIdAndUpdate(existing._id, { $set: setPayload }, { new: true }).lean()) as LeanRequestRecord | null;
  if (!updated) {
    return NextResponse.json({ message: "Request not found" }, { status: 404 });
  }

  if (updated.status === "ready" && !updated.createdAdId) {
    const createdAdId = await createAdFromRequest(updated);
    updated = (await AdRequest.findByIdAndUpdate(updated._id, { $set: { createdAdId } }, { new: true }).lean()) as LeanRequestRecord | null;
    if (!updated) {
      return NextResponse.json({ message: "Request not found" }, { status: 404 });
    }
  }

  return NextResponse.json({ request: toRequestDto(updated, session.user.role) });
}

function toRequestDto(record: LeanRequestRecord, role?: UserRole) {
  return {
    id: record._id.toString(),
    adType: record.adType,
    ownerUserId: record.ownerUserId.toString(),
    ownerEmail: record.ownerEmail,
    description: record.description,
    status: record.status,
    assigneeUserId: record.assigneeUserId ? record.assigneeUserId.toString() : null,
    assigneeEmail: record.assigneeEmail || "",
    assigneeRole: record.assigneeRole || null,
    payload: sanitizeRequestPayloadByRole(record.payload || {}, role),
    createdAdId: record.createdAdId || "",
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function sanitizeRequestPayloadByRole(payload: Record<string, unknown>, role?: UserRole) {
  if (role !== "client") {
    return payload;
  }
  if (payload.assignedAccountScope !== "technical") {
    return payload;
  }
  return {
    ...payload,
    assignedAccountId: "",
    assignedAccountProvider: "",
    assignedAccountLabel: "Технічний",
    assignedAccountOwnerEmail: "",
  };
}

function validatePayloadForReady(adType: AdType, payload: Record<string, unknown>) {
  if (adType === "landing-sites") {
    const parsed = landingPayloadSchema.safeParse(normalizeLandingPayload(payload));
    if (!parsed.success) {
      return { success: false as const, message: "Для статусу \"Готово\" заповніть назву, домен і бюджет." };
    }
    return { success: true as const };
  }
  if (adType === "outdoor-screens") {
    const parsed = outdoorPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      return { success: false as const, message: "Для статусу \"Готово\" заповніть кампанію, місто і код екрана." };
    }
    return { success: true as const };
  }
  const parsed = socialPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false as const,
      message: "Для статусу \"Готово\" заповніть кампанію та обов'язкові поля для обраного режиму соц-банера.",
    };
  }
  return { success: true as const };
}

async function createAdFromRequest(record: LeanRequestRecord) {
  if (record.adType === "landing-sites") {
    const payload = landingPayloadSchema.parse(normalizeLandingPayload(record.payload));
    const created = await LandingSiteAd.create({
      projectName: payload.projectName,
      domain: payload.domain,
      adLink: payload.adLink,
      trackingToken: payload.adLink ? generateTrackingToken("landing") : undefined,
      codeArchiveData: payload.codeArchiveData,
      codeArchiveName: payload.codeArchiveName,
      budget: payload.budget,
      owner: record.ownerEmail,
      status: "Published",
    });
    return created._id.toString();
  }

  if (record.adType === "outdoor-screens") {
    const payload = outdoorPayloadSchema.parse(record.payload);
    const billboard = await Billboard.findOne({ code: payload.screenCode.trim().toUpperCase() }).select({ _id: 1, code: 1, city: 1 }).lean();
    const created = await OutdoorScreenAd.create({
      campaignName: payload.campaignName,
      city: billboard?.city || payload.city,
      screenCode: billboard?.code || payload.screenCode,
      bannerUrl: payload.bannerUrl,
      billboardId: billboard?._id,
      owner: record.ownerEmail,
      status: "Live",
    });
    return created._id.toString();
  }

  const payload = socialPayloadSchema.parse(record.payload);
  const created = await SocialBannerAd.create({
    campaignName: payload.campaignName,
    bannerMode: payload.bannerMode,
    platform: payload.platform,
    placementTargets: payload.placementTargets,
    adLink: payload.adLink,
    trackingToken: payload.adLink ? generateTrackingToken("social") : undefined,
    targetAudienceDescription: payload.targetAudienceDescription,
    assignedAccountScope: payload.assignedAccountScope,
    assignedAccountProvider: payload.assignedAccountProvider,
    assignedAccountId: payload.assignedAccountId,
    assignedAccountLabel: payload.assignedAccountLabel,
    assignedAccountOwnerEmail: payload.assignedAccountOwnerEmail,
    bannerUrl: payload.bannerUrl,
    owner: record.ownerEmail,
    status: "Published",
  });
  return created._id.toString();
}

function validateSocialPayload(payload: Record<string, unknown>) {
  const platform = typeof payload.platform === "string" && payload.platform.length > 0 ? payload.platform : undefined;
  const bannerMode: "turnkey" | "self_host" =
    payload.bannerMode === "turnkey" || (!payload.bannerMode && platform) ? "turnkey" : "self_host";
  const rawPlacementTargets = Array.isArray(payload.placementTargets) ? payload.placementTargets : [];
  const placementTargets = rawPlacementTargets.filter(
    (target): target is SocialBannerPlacementOption =>
      typeof target === "string" && SOCIAL_BANNER_PLACEMENT_OPTIONS.includes(target as SocialBannerPlacementOption)
  );
  const adLink = typeof payload.adLink === "string" && payload.adLink.trim().length > 0 ? payload.adLink.trim() : undefined;
  const targetAudienceDescription =
    typeof payload.targetAudienceDescription === "string" && payload.targetAudienceDescription.trim().length > 0
      ? payload.targetAudienceDescription.trim()
      : undefined;
  const assignedAccountScope = payload.assignedAccountScope === "technical" ? "technical" : "owner";
  const assignedAccountId =
    typeof payload.assignedAccountId === "string" && payload.assignedAccountId.trim().length > 0
      ? payload.assignedAccountId.trim()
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
    payload: {
      bannerMode,
      platform: bannerMode === "turnkey" ? platform : undefined,
      placementTargets: bannerMode === "turnkey" ? normalizedPlacementTargets : undefined,
      adLink: bannerMode === "turnkey" ? adLink : undefined,
      targetAudienceDescription: bannerMode === "turnkey" ? targetAudienceDescription : undefined,
      assignedAccountScope: bannerMode === "turnkey" ? assignedAccountScope : undefined,
      assignedAccountId: bannerMode === "turnkey" ? assignedAccountId : undefined,
    },
  };
}

async function normalizeSocialPayload(
  input: Record<string, unknown>,
  context: { role: UserRole; userId: string; ownerEmail: string; enforceRoleRestrictions: boolean }
) {
  const socialValidation = validateSocialPayload(input);
  if (!socialValidation.success) {
    return socialValidation;
  }

  const assignedValidation = await validateAssignedAccountState({
    role: context.role,
    userId: context.userId,
    ownerEmail: context.ownerEmail,
    bannerMode: socialValidation.payload.bannerMode,
    platform: socialValidation.payload.platform,
    assignedAccountScope: socialValidation.payload.assignedAccountScope,
    assignedAccountId: socialValidation.payload.assignedAccountId,
    enforceRoleRestrictions: context.enforceRoleRestrictions,
  });
  if (!assignedValidation.success) {
    return assignedValidation;
  }

  return {
    success: true as const,
    payload: {
      ...input,
      ...socialValidation.payload,
      assignedAccountScope: assignedValidation.assignedAccountScope,
      assignedAccountProvider: assignedValidation.assignedAccountProvider,
      assignedAccountId: assignedValidation.assignedAccountId,
      assignedAccountLabel: assignedValidation.assignedAccountLabel,
      assignedAccountOwnerEmail: assignedValidation.assignedAccountOwnerEmail,
    },
  };
}

function normalizeLandingPayload(payload: Record<string, unknown>) {
  const adLink = typeof payload.adLink === "string" && payload.adLink.trim().length > 0 ? payload.adLink.trim() : undefined;
  return {
    ...payload,
    adLink,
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

  if (!Types.ObjectId.isValid(normalizedAccountId)) {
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
