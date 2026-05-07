import { Model, Schema, Types, model, models } from "mongoose";

export interface IBalanceTopUp {
  clientUserId: Types.ObjectId;
  clientEmail: string;
  clientName: string;
  amount: number;
  cardBrand: string;
  cardLast4: string;
  cardHolderName: string;
  createdAt: Date;
  updatedAt: Date;
}

type BalanceTopUpModel = Model<IBalanceTopUp>;

const balanceTopUpSchema = new Schema<IBalanceTopUp, BalanceTopUpModel>(
  {
    clientUserId: { type: Schema.Types.ObjectId, required: true, ref: "User", index: true },
    clientEmail: { type: String, required: true, trim: true, lowercase: true, index: true },
    clientName: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 1 },
    cardBrand: { type: String, required: true, trim: true },
    cardLast4: { type: String, required: true, trim: true },
    cardHolderName: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

balanceTopUpSchema.index({ createdAt: -1 });

export const BalanceTopUp =
  (models.BalanceTopUp as BalanceTopUpModel) ||
  model<IBalanceTopUp, BalanceTopUpModel>("BalanceTopUp", balanceTopUpSchema);
