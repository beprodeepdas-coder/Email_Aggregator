// src/queue/jobs/syncJob.ts

import { ConsumeMessage, Channel } from 'amqplib';
import { SyncMailJob } from '../publisher';
import { profileRepository } from '../../repositories/profile.repo';
import { ProviderFactory } from '../../providers/ProviderFactory';
import { activityRepository } from '../../repositories/activity.repo';
import { QUEUES } from '../queues';
import mongoose from 'mongoose';

const MAX_ATTEMPTS = 3;
const BACKOFF_MS   = [0, 5_000, 30_000];

export const handleSyncJob = async (
    msg: ConsumeMessage,
    channel: Channel
): Promise<void> => {
    let job: SyncMailJob;

    try {
        job = JSON.parse(msg.content.toString()) as SyncMailJob;
    } catch {
        console.error('[SyncJob] Malformed message — sending to DLQ');
        channel.nack(msg, false, false);
        return;
    }

    console.log(`[SyncJob] ${job.jobId} attempt ${job.attempt}/${job.maxAttempts}`);

    try {
        const profile = await profileRepository.findById(job.profileId);

        if (!profile || profile.status !== 'active') {
            console.warn(`[SyncJob] Profile ${job.profileId} unavailable — discarding`);
            channel.ack(msg);
            return;
        }

        // ── Create or update Activity record ──────────────────────────────────
        // On attempt 1 — create fresh Activity
        // On retry attempts — reuse existing Activity and append retry event
        let activity = await activityRepository.findByJobId(job.jobId);

        if (!activity) {
            activity = await activityRepository.create({
                userId:    new mongoose.Types.ObjectId(job.userId),
                profileId: new mongoose.Types.ObjectId(job.profileId),
                type:      'sync',
                status:    'in_progress',
                startedAt: new Date(),
                jobId:     job.jobId,
                summary:   { total: 0, succeeded: 0, failed: 0 },
                events: [{
                    ts:        new Date(),
                    state:     'syncing',
                    profileId: job.profileId,
                }],
            });
        } else {
            // Retry — append retrying event
            await activityRepository.pushEvent(job.jobId, {
                ts:        new Date(),
                state:     `retrying (attempt ${job.attempt})`,
                profileId: job.profileId,
            });
            await activityRepository.updateStatus(job.jobId, 'in_progress');
        }

        // ── Run sync ──────────────────────────────────────────────────────────
        const provider = ProviderFactory.create(profile);
        const result   = await provider.syncMessages({
            fromDate: job.fromDate,
            toDate:   job.toDate,
        });

        await profileRepository.updateLastSyncAt(job.profileId, new Date());

        // ── Mark completed ────────────────────────────────────────────────────
        await activityRepository.updateStatus(job.jobId, 'completed', {
            endedAt: new Date(),
            summary: {
                total:     result.synced + result.failed,
                succeeded: result.synced,
                failed:    result.failed,
            },
        });

        await activityRepository.pushEvent(job.jobId, {
            ts:        new Date(),
            state:     'completed',
            profileId: job.profileId,
        });

        console.log(`[SyncJob] ${job.jobId} done — synced: ${result.synced}, failed: ${result.failed}`);
        channel.ack(msg);

    } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.error(`[SyncJob] ${job.jobId} attempt ${job.attempt} failed: ${errMsg}`);

        channel.ack(msg);

        if (job.attempt < (job.maxAttempts ?? MAX_ATTEMPTS)) {
            const backoff = BACKOFF_MS[job.attempt - 1] ?? 30_000;
            console.log(`[SyncJob] Retrying in ${backoff}ms`);

            // Append failed event but don't mark terminal yet — more retries coming
            await activityRepository.pushEvent(job.jobId, {
                ts:        new Date(),
                state:     'failed',
                profileId: job.profileId,
                error:     errMsg,
            }).catch(() => {});

            setTimeout(() => {
                const retryPayload: SyncMailJob = { ...job, attempt: job.attempt + 1 };
                channel.sendToQueue(
                    QUEUES.SYNC_MAIL,
                    Buffer.from(JSON.stringify(retryPayload)),
                    { persistent: true, contentType: 'application/json', messageId: job.jobId }
                );
            }, backoff);

        } else {
            // Exhausted all retries — mark terminal failed
            await activityRepository.updateStatus(job.jobId, 'failed', {
                endedAt: new Date(),
            }).catch(() => {});

            await activityRepository.pushEvent(job.jobId, {
                ts:        new Date(),
                state:     'failed',
                profileId: job.profileId,
                error:     errMsg,
            }).catch(() => {});

            console.error(`[SyncJob] ${job.jobId} exhausted retries — publishing to DLQ`);
            const dlqPayload = { ...job, failedAt: new Date().toISOString(), lastError: errMsg };
            channel.sendToQueue(
                'sync_mail.dlq',
                Buffer.from(JSON.stringify(dlqPayload)),
                { persistent: true, contentType: 'application/json' }
            );
        }
    }
};