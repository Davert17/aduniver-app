import { Model, Schema, Types, model, models } from "mongoose";
import type { UserRole } from "@/lib/constants/roles";

export interface IAdRequestMessage {
  requestId: Types.ObjectId;
  authorUserId: Types.ObjectId;
  authorName: string;
  authorRole: UserRole;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

type AdRequestMessageModel = Model<IAdRequestMessage>;

const adRequestMessageSchema = new Schema<IAdRequestMessage, AdRequestMessageModel>(
  {
    requestId: { type: Schema.Types.ObjectId, required: true, ref: "AdRequest", index: true },
    authorUserId: { type: Schema.Types.ObjectId, required: true, ref: "User" },
    authorName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    authorRole: { type: String, required: true, enum: ["admin", "client", "manager", "developer", "designer"] },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
  },
  { timestamps: true }
);

adRequestMessageSchema.index({ requestId: 1, createdAt: 1 });

export const AdRequestMessage =
  (models.AdRequestMessage as AdRequestMessageModel) ||
  model<IAdRequestMessage, AdRequestMessageModel>("AdRequestMessage", adRequestMessageSchema);

