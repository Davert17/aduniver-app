import { Model, Schema, model, models } from "mongoose";

export interface IBillboard {
  code: string;
  title: string;
  city: string;
  address: string;
  dayPrice: number;
  ipAddress: string;
  accessToken: string;
  latitude: number;
  longitude: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

type BillboardModel = Model<IBillboard>;

const billboardSchema = new Schema<IBillboard, BillboardModel>(
  {
    code: { type: String, required: true, trim: true, unique: true },
    title: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    dayPrice: { type: Number, required: true, min: 0, default: 1000 },
    ipAddress: { type: String, required: true, trim: true },
    accessToken: { type: String, required: true, trim: true },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const cachedBillboardModel = models.Billboard as BillboardModel | undefined;
if (cachedBillboardModel && !cachedBillboardModel.schema.path("dayPrice")) {
  delete models.Billboard;
}

export const Billboard = (models.Billboard as BillboardModel) || model<IBillboard, BillboardModel>("Billboard", billboardSchema);
