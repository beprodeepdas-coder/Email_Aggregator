// src/models/Profile.ts
import mongoose, { Schema, Document } from 'mongoose';

export type ProviderType = 'gmail' | 'imap';
export type ProfileStatus = 'active' | 'error' | 'requires_reauth' | 'paused' | 'inactive';

export interface IProfile extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  provider: ProviderType;
  email: string;
  displayName?: string;
  status: ProfileStatus;
  credentials?: {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: Date;
  };
  imapConfig?: {
    host: string;
    port: number;
    secure: boolean;
  };
  smtpConfig?: {
    host: string;
    port: number;
    secure: boolean;
  };
  // Store app password encrypted — NOT plaintext
  // Use a separate secrets store or encrypt before save
  appPassword?: string;
  lastSyncAt?: Date;
}

const ProfileSchema = new Schema<IProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['gmail', 'imap'], required: true },
    email: { type: String, required: true },
    displayName: String,
    status: { type: String, enum: ['active', 'error', 'requires_reauth', 'paused'], default: 'paused' },
    credentials: {
      accessToken: String,
      refreshToken: String,
      expiresAt: Date,
    },
    imapConfig: {
      host: String,
      port: Number,
      secure: Boolean,
    },
    smtpConfig: {
      host: String,
      port: Number,
      secure: Boolean,
    },
    appPassword: String, // Encrypt this — see note below
    lastSyncAt: Date,
  },
  { timestamps: true }
);

// Compound index: one profile per email per user
ProfileSchema.index({ userId: 1, email: 1 }, { unique: true });

const Profile = mongoose.model<IProfile>('Profile', ProfileSchema);

export default Profile;