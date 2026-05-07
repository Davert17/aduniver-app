import { Types } from "mongoose";
import { Model, Schema, model, models } from "mongoose";

export interface IOutdoorScreenAd {
  campaignName: string;
  city: string;
  screenCode: string;
  billboardId?: Types.ObjectId;
  bannerUrl?: string;
  owner: string;
  status: "Draft" | "Booked" | "Live";
  createdAt: Date;
  updatedAt: Date;
}

type OutdoorScreenAdModel = Model<IOutdoorScreenAd>;

const outdoorScreenAdSchema = new Schema<IOutdoorScreenAd, OutdoorScreenAdModel>(
  {
    campaignName: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    screenCode: { type: String, required: true, trim: true },
    billboardId: { type: Schema.Types.ObjectId, ref: "Billboard" },
    bannerUrl: { type: String, trim: true },
    owner: { type: String, required: true, trim: true },
    status: { type: String, enum: ["Draft", "Booked", "Live"], default: "Draft" },
  },
  { timestamps: true }
);

const cachedOutdoorScreenAdModel = models.OutdoorScreenAd as OutdoorScreenAdModel | undefined;
if (cachedOutdoorScreenAdModel && (!cachedOutdoorScreenAdModel.schema.path("billboardId") || !cachedOutdoorScreenAdModel.schema.path("bannerUrl"))) {
  delete models.OutdoorScreenAd;
}

export const OutdoorScreenAd =
  (models.OutdoorScreenAd as OutdoorScreenAdModel) ||
  model<IOutdoorScreenAd, OutdoorScreenAdModel>("OutdoorScreenAd", outdoorScreenAdSchema);
