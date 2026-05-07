import { Model, Schema, Types, model, models } from "mongoose";

export interface IPublicationBooking {
  outdoorScreenAdId: Types.ObjectId;
  billboardId: Types.ObjectId;
  clientUserId: Types.ObjectId;
  clientEmail: string;
  clientName: string;
  startDate: Date;
  endDate: Date;
  days: number;
  dayPrice: number;
  totalPrice: number;
  status: "scheduled" | "canceled";
  createdAt: Date;
  updatedAt: Date;
}

type PublicationBookingModel = Model<IPublicationBooking>;

const publicationBookingSchema = new Schema<IPublicationBooking, PublicationBookingModel>(
  {
    outdoorScreenAdId: { type: Schema.Types.ObjectId, required: true, ref: "OutdoorScreenAd", index: true },
    billboardId: { type: Schema.Types.ObjectId, required: true, ref: "Billboard", index: true },
    clientUserId: { type: Schema.Types.ObjectId, required: true, ref: "User", index: true },
    clientEmail: { type: String, required: true, trim: true, lowercase: true, index: true },
    clientName: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true, index: true },
    days: { type: Number, required: true, min: 1 },
    dayPrice: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["scheduled", "canceled"], default: "scheduled", index: true },
  },
  { timestamps: true }
);

publicationBookingSchema.index({ billboardId: 1, startDate: 1, endDate: 1 });

export const PublicationBooking =
  (models.PublicationBooking as PublicationBookingModel) ||
  model<IPublicationBooking, PublicationBookingModel>("PublicationBooking", publicationBookingSchema);
