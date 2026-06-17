// src/models/profile.model.ts

import mongoose, { Schema, Document } from 'mongoose';

export type ProviderType   = 'gmail' | 'imap';
export type ProfileStatus  = 'active' | 'error' | 'requires_reauth' | 'paused' | 'inactive';

export interface IProfile extends Document {
  _id: mongoose.Types.ObjectId;
  userId:      mongoose.Types.ObjectId;
  provider:    ProviderType;
  email:       string;
  displayName?: string;
  status:      ProfileStatus;
  credentials?: {
    accessToken?:  string;
    refreshToken?: string;
    expiresAt?:    Date;
  };
  imapConfig?: {
    host:   string;
    port:   number;
    secure: boolean;
  };
  smtpConfig?: {
    host:   string;
    port:   number;
    secure: boolean;
  };
  appPassword?:     string;
  lastSyncAt?:      Date;
  // Ordered list of profile IDs to fall back to on send failure.
  // The worker tries them in array order after the primary profile exhausts retries.
  fallbackProfiles: mongoose.Types.ObjectId[];
}

const ProfileSchema = new Schema<IProfile>(
  {
    userId:   { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['gmail', 'imap'], required: true },
    email:    { type: String, required: true },
    displayName: String,
    status: {
      type:    String,
      enum:    ['active', 'error', 'requires_reauth', 'paused', 'inactive'],
      default: 'paused',
    },
    credentials: {
      accessToken:  String,
      refreshToken: String,
      expiresAt:    Date,
    },
    imapConfig: {
      host:   String,
      port:   Number,
      secure: Boolean,
    },
    smtpConfig: {
      host:   String,
      port:   Number,
      secure: Boolean,
    },
    appPassword: String,
    lastSyncAt:  Date,
    fallbackProfiles: [{ type: Schema.Types.ObjectId, ref: 'Profile', default: [] }],
  },
  { timestamps: true }
);

ProfileSchema.index({ userId: 1, email: 1 }, { unique: true });

const Profile = mongoose.model<IProfile>('Profile', ProfileSchema);

export default Profile;