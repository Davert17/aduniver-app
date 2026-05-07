import { Model, Schema, Types, model, models } from "mongoose";

export interface IFacebookAdsAccount {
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
  isTechnical: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

type FacebookAdsAccountModel = Model<IFacebookAdsAccount>;

const facebookAdsAccountSchema = new Schema<IFacebookAdsAccount, FacebookAdsAccountModel>(
  {
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    ownerEmail: { type: String, required: true, trim: true, lowercase: true, index: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    createdByEmail: { type: String, required: true, trim: true, lowercase: true },
    accountName: { type: String, required: true, trim: true, minlength: 2, maxlength: 140 },
    adAccountId: { type: String, required: true, trim: true, minlength: 3, maxlength: 80 },
    businessManagerId: { type: String, trim: true, maxlength: 80 },
    pageId: { type: String, trim: true, maxlength: 80 },
    pixelId: { type: String, trim: true, maxlength: 80 },
    accessToken: { type: String, trim: true, maxlength: 4000 },
    tokenExpiresAt: { type: Date },
    currencyCode: { type: String, trim: true, maxlength: 20 },
    timeZone: { type: String, trim: true, maxlength: 100 },
    login: { type: String, trim: true, maxlength: 255 },
    password: { type: String, trim: true, maxlength: 255 },
    isTechnical: { type: Boolean, default: false, index: true },
    notes: { type: String, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

facebookAdsAccountSchema.index({ ownerUserId: 1, adAccountId: 1 }, { unique: true });

export const FacebookAdsAccount =
  (models.FacebookAdsAccount as FacebookAdsAccountModel) ||
  model<IFacebookAdsAccount, FacebookAdsAccountModel>("FacebookAdsAccount", facebookAdsAccountSchema);
