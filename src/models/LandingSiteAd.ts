import { Model, Schema, model, models } from "mongoose";

export interface ILandingSiteAd {
  projectName: string;
  domain: string;
  adLink?: string;
  trackingToken?: string;
  codeArchiveData?: string;
  codeArchiveName?: string;
  owner: string;
  budget: number;
  status: "Draft" | "In Progress" | "Published";
  createdAt: Date;
  updatedAt: Date;
}

type LandingSiteAdModel = Model<ILandingSiteAd>;

const landingSiteAdSchema = new Schema<ILandingSiteAd, LandingSiteAdModel>(
  {
    projectName: { type: String, required: true, trim: true },
    domain: { type: String, required: true, trim: true },
    adLink: { type: String, trim: true },
    trackingToken: { type: String, trim: true, unique: true, sparse: true, index: true },
    codeArchiveData: { type: String, trim: true },
    codeArchiveName: { type: String, trim: true },
    owner: { type: String, required: true, trim: true },
    budget: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["Draft", "In Progress", "Published"], default: "Draft" },
  },
  { timestamps: true }
);

const cachedLandingSiteAdModel = models.LandingSiteAd as LandingSiteAdModel | undefined;
if (
  cachedLandingSiteAdModel &&
  (
    !cachedLandingSiteAdModel.schema.path("codeArchiveData") ||
    !cachedLandingSiteAdModel.schema.path("codeArchiveName") ||
    !cachedLandingSiteAdModel.schema.path("adLink") ||
    !cachedLandingSiteAdModel.schema.path("trackingToken")
  )
) {
  delete models.LandingSiteAd;
}

export const LandingSiteAd =
  (models.LandingSiteAd as LandingSiteAdModel) ||
  model<ILandingSiteAd, LandingSiteAdModel>("LandingSiteAd", landingSiteAdSchema);
