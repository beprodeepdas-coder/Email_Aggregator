import { Types } from "mongoose";
import Profile, { IProfile, ProfileStatus } from "../models/profile.model";

export const profileRepository = {
    findById: (id: string | Types.ObjectId) => Profile.findById(id),

    findByIdAndUser: (id: string | Types.ObjectId, userId: Types.ObjectId) =>
        Profile.findOne({ _id: id, userId }),

    findByEmailAndUser: (email: string, userId: Types.ObjectId) =>
        Profile.findOne({ email, userId }),

    findAllByUser: (userId: Types.ObjectId) => Profile.find({ userId }).lean(),

    findActiveByUser: (userId: Types.ObjectId) =>
        Profile.find({ userId, status: "active" }).lean(),

    create: (data: Partial<IProfile>) => Profile.create(data),

    upsertGmail: (
        userId: Types.ObjectId,
        email: string,
        data: {
            displayName?: string;
            status: ProfileStatus;
            credentials: {
                accessToken: string;
                refreshToken?: string;
                expiresAt?: Date;
            };
        }
    ) =>
        Profile.findOneAndUpdate(
            { userId, email, provider: "gmail" },
            {
                $set: {
                    displayName: data.displayName,
                    status: data.status,
                    credentials: data.credentials,
                },
                $setOnInsert: {
                    userId,
                    email,
                    provider: "gmail",
                },
            },
            { upsert: true, new: true }
        ),

    updateStatus: (
        id: string | Types.ObjectId,
        userId: Types.ObjectId,
        status: ProfileStatus
    ) =>
        Profile.findOneAndUpdate(
            { _id: id, userId },
            { $set: { status } },
            { new: true }
        ),

    updateLastSyncAt: (id: string | Types.ObjectId, date: Date) =>
        Profile.findByIdAndUpdate(id, { $set: { lastSyncAt: date } }),

    updateFallbacks: (
        id: string | Types.ObjectId,
        userId: Types.ObjectId,
        fallbackProfiles: Types.ObjectId[]
    ) =>
        Profile.findOneAndUpdate(
            { _id: id, userId },
            { $set: { fallbackProfiles } },
            { new: true }
        ),
};
// import Profile, { IProfile } from '../models/profile.model';

// export const profileRepo = {
//   findById: (id: string) =>
//     Profile.findById(id),

//   findByEmail: (email: string) =>
//     Profile.findOne({ email }),

//   upsert: (email: string, data: Partial<IProfile>) =>
//     Profile.findOneAndUpdate(
//       { email },
//       { ...data, email },
//       { upsert: true, new: true }
//     ),

//   updateStatus: (id: string, status: IProfile['status']) =>
//     Profile.findByIdAndUpdate(id, { status }, { new: true }),
//   findAllActive: () =>
//   Profile.find({ status: 'active' }),
// };
