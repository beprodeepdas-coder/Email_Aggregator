import mongoose, { Document, Schema } from "mongoose";

export interface IProfile extends Document {
  email:        string;
  provider:     "gmail";
  accessToken:  string;
  refreshToken?: string;
  tokenExpiry?: Date;
  status:       "active" | "disconnected";
  createdAt:    Date;
  updatedAt:    Date;
}

const ProfileSchema = new Schema<IProfile>(
  {
    email:        { type: String, required: true },
    provider:     { type: String, enum: ["gmail"], required: true },
    accessToken:  { type: String, required: true },
    refreshToken: { type: String },
    tokenExpiry:  { type: Date },
    status:       { type: String, enum: ["active", "disconnected"], default: "active" },
  },
  { timestamps: true }
);

ProfileSchema.index({ email: 1, provider: 1 }, { unique: true });

export default mongoose.model<IProfile>("Profile", ProfileSchema);