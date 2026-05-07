import { Types } from "mongoose";
import type { AdAccountProvider, AdAccountOptionDto } from "@/lib/ad-accounts";
import type { UserRole } from "@/lib/constants/roles";
import { canManageAllAdAccounts, canViewAdAccountCredentials } from "@/lib/ad-accounts";
import { GoogleAdsAccount } from "@/models/GoogleAdsAccount";
import { FacebookAdsAccount } from "@/models/FacebookAdsAccount";

type LeanGoogleAccount = {
  _id: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  ownerEmail: string;
  createdByUserId: Types.ObjectId;
  createdByEmail: string;
  accountName: string;
  customerId: string;
  managerCustomerId?: string;
  developerToken?: string;
  refreshToken?: string;
  accessToken?: string;
  tokenExpiresAt?: Date;
  currencyCode?: string;
  timeZone?: string;
  login?: string;
  password?: string;
  isTechnical?: boolean;
  notes?: string;
  createdAt: Date;
};

type LeanFacebookAccount = {
  _id: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  ownerEmail: string;
  createdByUserId: Types.ObjectId;
  createdByEmail: string;
  accountName: string;
  adAccountId: string;
  businessManagerId?: string;
  pageId?: string;
  pixelId?: string;
  accessToken?: string;
  tokenExpiresAt?: Date;
  currencyCode?: string;
  timeZone?: string;
  login?: string;
  password?: string;
  isTechnical?: boolean;
  notes?: string;
  createdAt: Date;
};

type AccountQueryFilter = {
  ownerUserId?: string;
  ownerEmail?: string;
  createdByUserId?: string;
  isTechnical?: boolean;
};

export type AdAccountListRow = {
  id: string;
  provider: AdAccountProvider;
  ownerUserId: string;
  ownerEmail: string;
  createdByUserId: string;
  createdByEmail: string;
  accountName: string;
  customerId?: string;
  managerCustomerId?: string;
  adAccountId?: string;
  businessManagerId?: string;
  pageId?: string;
  pixelId?: string;
  developerToken?: string;
  refreshToken?: string;
  accessToken?: string;
  tokenExpiresAt: string;
  currencyCode: string;
  timeZone: string;
  login: string;
  password: string;
  isTechnical: boolean;
  notes: string;
  createdAt: string;
};

export type AdAccountOption = AdAccountOptionDto;

export async function getAdAccountsRows(provider: AdAccountProvider, userRole: UserRole, filter: AccountQueryFilter = {}) {
  const query = buildQuery(filter);
  const showCredentials = canViewAdAccountCredentials(userRole);

  if (provider === "google_ads") {
    const records = (await GoogleAdsAccount.find(query).sort({ createdAt: -1 }).lean()) as LeanGoogleAccount[];
    return records.map((record) => ({
      id: record._id.toString(),
      provider,
      ownerUserId: record.ownerUserId.toString(),
      ownerEmail: record.ownerEmail,
      createdByUserId: record.createdByUserId.toString(),
      createdByEmail: record.createdByEmail,
      accountName: record.accountName,
      customerId: record.customerId,
      managerCustomerId: record.managerCustomerId || "",
      developerToken: record.developerToken || "",
      refreshToken: record.refreshToken || "",
      accessToken: record.accessToken || "",
      tokenExpiresAt: record.tokenExpiresAt ? record.tokenExpiresAt.toISOString().slice(0, 16) : "",
      currencyCode: record.currencyCode || "",
      timeZone: record.timeZone || "",
      login: showCredentials ? record.login || "" : "",
      password: showCredentials ? record.password || "" : "",
      isTechnical: Boolean(record.isTechnical),
      notes: record.notes || "",
      createdAt: record.createdAt.toISOString(),
    }));
  }

  const records = (await FacebookAdsAccount.find(query).sort({ createdAt: -1 }).lean()) as LeanFacebookAccount[];
  return records.map((record) => ({
    id: record._id.toString(),
    provider,
    ownerUserId: record.ownerUserId.toString(),
    ownerEmail: record.ownerEmail,
    createdByUserId: record.createdByUserId.toString(),
    createdByEmail: record.createdByEmail,
    accountName: record.accountName,
    adAccountId: record.adAccountId,
    businessManagerId: record.businessManagerId || "",
    pageId: record.pageId || "",
    pixelId: record.pixelId || "",
    accessToken: record.accessToken || "",
    tokenExpiresAt: record.tokenExpiresAt ? record.tokenExpiresAt.toISOString().slice(0, 16) : "",
    currencyCode: record.currencyCode || "",
    timeZone: record.timeZone || "",
    login: showCredentials ? record.login || "" : "",
    password: showCredentials ? record.password || "" : "",
    isTechnical: Boolean(record.isTechnical),
    notes: record.notes || "",
    createdAt: record.createdAt.toISOString(),
  }));
}

export async function getAdAccountById(provider: AdAccountProvider, id: string) {
  if (!Types.ObjectId.isValid(id)) {
    return null;
  }
  if (provider === "google_ads") {
    return (await GoogleAdsAccount.findById(id).lean()) as LeanGoogleAccount | null;
  }
  return (await FacebookAdsAccount.findById(id).lean()) as LeanFacebookAccount | null;
}

export async function getAssignableAdAccountOptions({
  provider,
  role,
  ownerEmail,
  currentUserId,
}: {
  provider: AdAccountProvider;
  role: UserRole;
  ownerEmail: string;
  currentUserId: string;
}) {
  const normalizedOwnerEmail = ownerEmail.toLowerCase();
  const query: Record<string, unknown> = {};

  if (canManageAllAdAccounts(role)) {
    query.$or = [{ ownerEmail: normalizedOwnerEmail }, { isTechnical: true }];
  } else {
    query.ownerUserId = new Types.ObjectId(currentUserId);
    query.createdByUserId = new Types.ObjectId(currentUserId);
    query.isTechnical = false;
  }

  if (provider === "google_ads") {
    const rows = (await GoogleAdsAccount.find(query).sort({ createdAt: -1 }).lean()) as LeanGoogleAccount[];
    return rows.map((row) => ({
      id: row._id.toString(),
      provider,
      accountName: row.accountName,
      ownerUserId: row.ownerUserId.toString(),
      ownerEmail: row.ownerEmail,
      isTechnical: Boolean(row.isTechnical),
      label: `${row.accountName} (${row.customerId})`,
    }));
  }

  const rows = (await FacebookAdsAccount.find(query).sort({ createdAt: -1 }).lean()) as LeanFacebookAccount[];
  return rows.map((row) => ({
    id: row._id.toString(),
    provider,
    accountName: row.accountName,
    ownerUserId: row.ownerUserId.toString(),
    ownerEmail: row.ownerEmail,
    isTechnical: Boolean(row.isTechnical),
    label: `${row.accountName} (${row.adAccountId})`,
  }));
}

export async function getAllAdAccountOptionsForRole(role: UserRole, currentUserId: string) {
  const [googleRows, facebookRows] = await Promise.all([
    getAllProviderOptions("google_ads", role, currentUserId),
    getAllProviderOptions("facebook", role, currentUserId),
  ]);

  return [...googleRows, ...facebookRows];
}

export function canUserAccessAccountRecord(
  role: UserRole,
  userId: string,
  record: { ownerUserId: Types.ObjectId; createdByUserId: Types.ObjectId }
) {
  if (canManageAllAdAccounts(role)) {
    return true;
  }
  return record.ownerUserId.toString() === userId && record.createdByUserId.toString() === userId;
}

function buildQuery(filter: AccountQueryFilter) {
  const query: Record<string, unknown> = {};
  if (filter.ownerUserId && Types.ObjectId.isValid(filter.ownerUserId)) {
    query.ownerUserId = new Types.ObjectId(filter.ownerUserId);
  } else if (filter.ownerEmail) {
    query.ownerEmail = filter.ownerEmail.toLowerCase();
  }
  if (filter.createdByUserId && Types.ObjectId.isValid(filter.createdByUserId)) {
    query.createdByUserId = new Types.ObjectId(filter.createdByUserId);
  }
  if (typeof filter.isTechnical === "boolean") {
    query.isTechnical = filter.isTechnical;
  }
  return query;
}

export function getAccountProviderFromSocialPlatform(platform: unknown): AdAccountProvider | null {
  if (platform === "google_ads") {
    return "google_ads";
  }
  if (platform === "facebook") {
    return "facebook";
  }
  return null;
}

export function canSelectTechnicalAccount(role: UserRole) {
  return canManageAllAdAccounts(role);
}

async function getAllProviderOptions(provider: AdAccountProvider, role: UserRole, currentUserId: string): Promise<AdAccountOption[]> {
  const query: Record<string, unknown> = {};
  if (!canManageAllAdAccounts(role)) {
    query.ownerUserId = new Types.ObjectId(currentUserId);
    query.createdByUserId = new Types.ObjectId(currentUserId);
    query.isTechnical = false;
  }

  if (provider === "google_ads") {
    const rows = (await GoogleAdsAccount.find(query).sort({ createdAt: -1 }).lean()) as LeanGoogleAccount[];
    return rows.map((row) => ({
      id: row._id.toString(),
      provider,
      accountName: row.accountName,
      ownerUserId: row.ownerUserId.toString(),
      ownerEmail: row.ownerEmail,
      isTechnical: Boolean(row.isTechnical),
      label: `${row.accountName} (${row.customerId})`,
    }));
  }

  const rows = (await FacebookAdsAccount.find(query).sort({ createdAt: -1 }).lean()) as LeanFacebookAccount[];
  return rows.map((row) => ({
    id: row._id.toString(),
    provider,
    accountName: row.accountName,
    ownerUserId: row.ownerUserId.toString(),
    ownerEmail: row.ownerEmail,
    isTechnical: Boolean(row.isTechnical),
    label: `${row.accountName} (${row.adAccountId})`,
  }));
}
