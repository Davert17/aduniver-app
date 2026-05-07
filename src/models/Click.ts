import { Model, Schema, model, models } from "mongoose";
import type { UserRole } from "@/lib/constants/roles";
import type { ClickAdType } from "@/lib/clicks";

export interface IClick {
  adId: string;
  adType?: ClickAdType;
  ownerEmail?: string;
  trackingToken?: string;
  targetUrl?: string;
  platform?: string;
  ip: string;
  isBot: boolean;
  method: string;
  path: string;
  queryString?: string;
  userAgent?: string;
  referer?: string;
  origin?: string;
  host?: string;
  acceptLanguage?: string;
  acceptEncoding?: string;
  secChUa?: string;
  secChUaMobile?: string;
  secChUaPlatform?: string;
  xForwardedFor?: string;
  xRealIp?: string;
  cfConnectingIp?: string;
  cfIpCountry?: string;
  cfRegion?: string;
  cfCity?: string;
  cfTimezone?: string;
  requestHeaders?: Record<string, string>;
  requestMeta?: Record<string, unknown>;
  sessionUserId?: string;
  sessionUserRole?: UserRole;
  sessionUserEmail?: string;
  createdAt: Date;
  updatedAt: Date;
}

type ClickModel = Model<IClick>;

const clickSchema = new Schema<IClick, ClickModel>(
  {
    adId: { type: String, required: true, trim: true, index: true },
    adType: { type: String, trim: true, enum: ["landing-sites", "social-banners"], index: true },
    ownerEmail: { type: String, trim: true, lowercase: true, index: true },
    trackingToken: { type: String, trim: true, index: true },
    targetUrl: { type: String, trim: true, maxlength: 4000 },
    platform: { type: String, trim: true, index: true },
    ip: { type: String, required: true, trim: true, index: true },
    isBot: { type: Boolean, required: true, default: false, index: true },
    method: { type: String, required: true, trim: true, maxlength: 12 },
    path: { type: String, required: true, trim: true, maxlength: 2000 },
    queryString: { type: String, trim: true, maxlength: 4000 },
    userAgent: { type: String, trim: true, maxlength: 2000 },
    referer: { type: String, trim: true, maxlength: 2000 },
    origin: { type: String, trim: true, maxlength: 500 },
    host: { type: String, trim: true, maxlength: 500 },
    acceptLanguage: { type: String, trim: true, maxlength: 500 },
    acceptEncoding: { type: String, trim: true, maxlength: 500 },
    secChUa: { type: String, trim: true, maxlength: 1000 },
    secChUaMobile: { type: String, trim: true, maxlength: 100 },
    secChUaPlatform: { type: String, trim: true, maxlength: 100 },
    xForwardedFor: { type: String, trim: true, maxlength: 1000 },
    xRealIp: { type: String, trim: true, maxlength: 200 },
    cfConnectingIp: { type: String, trim: true, maxlength: 200 },
    cfIpCountry: { type: String, trim: true, maxlength: 50 },
    cfRegion: { type: String, trim: true, maxlength: 100 },
    cfCity: { type: String, trim: true, maxlength: 150 },
    cfTimezone: { type: String, trim: true, maxlength: 100 },
    requestHeaders: { type: Schema.Types.Mixed },
    requestMeta: { type: Schema.Types.Mixed },
    sessionUserId: { type: String, trim: true, index: true },
    sessionUserRole: { type: String, trim: true, index: true },
    sessionUserEmail: { type: String, trim: true, lowercase: true },
  },
  { timestamps: true }
);

clickSchema.index({ adId: 1, createdAt: -1 });
clickSchema.index({ platform: 1, createdAt: -1 });
clickSchema.index({ ownerEmail: 1, createdAt: -1 });
clickSchema.index({ trackingToken: 1, createdAt: -1 });

export const Click = (models.Click as ClickModel) || model<IClick, ClickModel>("Click", clickSchema);
