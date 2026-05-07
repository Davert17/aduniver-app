import { Model, Schema, model, models } from "mongoose";
import { ROLES, type UserRole } from "@/lib/constants/roles";

export interface IUser {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  balance: number;
  company?: string;
  paymentCards?: {
    holderName: string;
    brand: string;
    last4: string;
    expiry: string;
  }[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

type UserModel = Model<IUser>;

const userSchema = new Schema<IUser, UserModel>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, minlength: 8 },
    role: { type: String, enum: ROLES, required: true },
    balance: { type: Number, default: 0, min: 0 },
    company: { type: String, trim: true },
    paymentCards: [
      {
        _id: false,
        holderName: { type: String, trim: true },
        brand: { type: String, trim: true },
        last4: { type: String, trim: true },
        expiry: { type: String, trim: true },
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// If runtime has a stale cached model (without new paths), force recompilation.
const cachedUserModel = models.User as UserModel | undefined;
if (cachedUserModel && (!cachedUserModel.schema.path("paymentCards") || !cachedUserModel.schema.path("balance"))) {
  delete models.User;
}

export const User = (models.User as UserModel) || model<IUser, UserModel>("User", userSchema);
