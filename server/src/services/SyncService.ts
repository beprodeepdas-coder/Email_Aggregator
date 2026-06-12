import { Types } from 'mongoose';
import { ProviderFactory } from '../providers/ProviderFactory';
import { profileRepository } from '../repositories/profile.repo';
import {IProfile} from '../models/profile.model';

export interface SyncSummary {
  profileId: string;
  email: string;
  provider: string;
  synced: number;
  failed: number;
  errors?: string[];
  skipped?: string; // reason if not attempted
}

export const SyncService = {

  // Sync a single profile — enforces ownership
  syncOne: async (
    profileId: string,
    userId: Types.ObjectId
  ): Promise<SyncSummary> => {
    const profile = await profileRepository.findByIdAndUser(profileId, userId);

    if (!profile) {
      throw new Error('Profile not found');
    }

    if (profile.status !== 'active') {
      return {
        profileId: profile._id.toString() ,
        email: profile.email,
        provider: profile.provider,
        synced: 0,
        failed: 0,
        skipped: `Profile status is '${profile.status}' — only active profiles are synced`,
      };
    }

    const provider = ProviderFactory.create(profile);
    const result = await provider.syncMessages();

    // Update lastSyncAt regardless of partial failures
    await profileRepository.updateLastSyncAt(profile._id, new Date());

    return {
      profileId: profile._id.toString(),
      email: profile.email,
      provider: profile.provider,
      ...result,
    };
  },

  // Sync all active profiles for a user — runs sequentially
  // Sequential intentionally: parallel sync risks hitting Gmail rate limits
  // and makes error attribution harder. Change to Promise.allSettled in Phase 5
  // when RabbitMQ handles concurrency properly.
  syncAll: async (userId: Types.ObjectId): Promise<SyncSummary[]> => {
    const profiles = await profileRepository.findActiveByUser(userId);

    if (profiles.length === 0) {
      return [];
    }

    const results: SyncSummary[] = [];

    for (const profile of profiles) {
      try {
        const provider = ProviderFactory.create(profile);
        const result = await provider.syncMessages();

        await profileRepository.updateLastSyncAt(profile._id, new Date());

        results.push({
          profileId: profile._id.toString(),
          email: profile.email,
          provider: profile.provider,
          ...result,
        });
      } catch (err) {
        // One profile failing must not abort the rest
        const msg = err instanceof Error ? err.message : String(err);
        results.push({
          profileId: profile._id.toString(),
          email: profile.email,
          provider: profile.provider,
          synced: 0,
          failed: 1,
          errors: [msg],
        });
      }
    }

    return results;
  },

};