import { Model, Schema, Types, model, models } from "mongoose";

export interface IGoogleAdsAccount {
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
  isTechnical: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

type GoogleAdsAccountModel = Model<IGoogleAdsAccount>;

const googleAdsAccountSchema = new Schema<IGoogleAdsAccount, GoogleAdsAccountModel>(
  {
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    ownerEmail: { type: String, required: true, trim: true, lowercase: true, index: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    createdByEmail: { type: String, required: true, trim: true, lowercase: true },
    accountName: { type: String, required: true, trim: true, minlength: 2, maxlength: 140 },
    customerId: { type: String, required: true, trim: true, minlength: 3, maxlength: 40 },
    managerCustomerId: { type: String, trim: true, maxlength: 40 },
    developerToken: { type: String, trim: true, maxlength: 255 },
    refreshToken: { type: String, trim: true, maxlength: 4000 },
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

googleAdsAccountSchema.index({ ownerUserId: 1, customerId: 1 }, { unique: true });

export const GoogleAdsAccount =
  (models.GoogleAdsAccount as GoogleAdsAccountModel) ||
  model<IGoogleAdsAccount, GoogleAdsAccountModel>("GoogleAdsAccount", googleAdsAccountSchema);
