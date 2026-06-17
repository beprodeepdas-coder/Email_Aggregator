// src/queue/jobs/sendJob.ts

import { ConsumeMessage, Channel } from 'amqplib';
import { SendMailJob } from '../publisher';
import { profileRepository } from '../../repositories/profile.repo';
import { ProviderFactory } from '../../providers/ProviderFactory';
import { messageRepository } from '../../repositories/message.repo';
import { threadRepository } from '../../repositories/thread.repo';
import { resolveThreadKey } from '../../services/ThreadResolver';
import { activityRepository } from '../../repositories/activity.repo';
import { QUEUES } from '../queues';
import mongoose from 'mongoose';
import fs from 'fs/promises';

const MAX_ATTEMPTS = 3;
const BACKOFF_MS   = [0, 5_000, 30_000];

export const handleSendJob = async (
    msg: ConsumeMessage,
    channel: Channel
): Promise<void> => {
    let job: SendMailJob;

    try {
        job = JSON.parse(msg.content.toString()) as SendMailJob;
    } catch {
        console.error('[SendJob] Malformed message — sending to DLQ');
        channel.nack(msg, false, false);
        return;
    }

    console.log(`[SendJob] ${job.jobId} attempt ${job.attempt}/${job.maxAttempts} via profile ${job.profileId}`);

    channel.ack(msg);

    // ── Create Activity on first attempt ──────────────────────────────────────
    let activity = await activityRepository.findByJobId(job.jobId);
    if (!activity) {
        activity = await activityRepository.create({
            userId:    new mongoose.Types.ObjectId(job.userId),
            profileId: new mongoose.Types.ObjectId(job.profileId),
            type:      'send',
            status:    'queued',
            startedAt: new Date(),
            jobId:     job.jobId,
            summary:   { total: 1, succeeded: 0, failed: 0 },
            events: [{
                ts:        new Date(),
                state:     'queued',
                profileId: job.profileId,
            }],
        });
    }

    const sent = await trySendWithFallback(job, channel);

    if (!sent) {
        console.error(`[SendJob] ${job.jobId} — all profiles exhausted, sending to DLQ`);

        await activityRepository.updateStatus(job.jobId, 'failed', {
            endedAt: new Date(),
        }).catch(() => {});

        await activityRepository.pushEvent(job.jobId, {
            ts:    new Date(),
            state: 'failed — all profiles exhausted',
        }).catch(() => {});

        const dlqPayload = { ...job, failedAt: new Date().toISOString() };
        channel.sendToQueue(
            'send_mail.dlq',
            Buffer.from(JSON.stringify(dlqPayload)),
            { persistent: true, contentType: 'application/json' }
        );
    }
};

const trySendWithFallback = async (
    job: SendMailJob,
    channel: Channel
): Promise<boolean> => {
    const profileQueue = [job.profileId, ...(job.fallbackProfileIds ?? [])];

    for (let i = 0; i < profileQueue.length; i++) {
        const profileId = profileQueue[i];
        const isHandover = i > 0;

        if (isHandover) {
            console.warn(`[SendJob] ${job.jobId} — handover to profile ${profileId}`);
            await activityRepository.pushEvent(job.jobId, {
                ts:        new Date(),
                state:     'handover',
                profileId,
            }).catch(() => {});
        }

        const success = await attemptSend(job, profileId, channel);
        if (success) return true;

        console.warn(`[SendJob] ${job.jobId} — profile ${profileId} failed, trying next`);
    }

    return false;
};

const attemptSend = async (
    job: SendMailJob,
    profileId: string,
    channel: Channel
): Promise<boolean> => {
    const profile = await profileRepository.findById(profileId);

    if (!profile || profile.status !== 'active') {
        console.warn(`[SendJob] Profile ${profileId} unavailable — skipping`);
        await activityRepository.pushEvent(job.jobId, {
            ts:        new Date(),
            state:     'skipped — profile unavailable',
            profileId,
        }).catch(() => {});
        return false;
    }

    let lastError = '';

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            const provider = ProviderFactory.create(profile);

            const existingSent = await messageRepository.findByJobId(job.jobId);
            if (existingSent) {
                console.warn(`[SendJob] ${job.jobId} already sent (dedup) — skipping`);
                return true;
            }

            // ── Mark sending ──────────────────────────────────────────────────
            await activityRepository.updateStatus(job.jobId, 'in_progress').catch(() => {});
            await activityRepository.pushEvent(job.jobId, {
                ts:        new Date(),
                state:     attempt > 1 ? `retrying (attempt ${attempt})` : 'sending',
                profileId,
            }).catch(() => {});

            const attachments = await Promise.all(
                (job.attachments ?? []).map(async (a) => ({
                    filename: a.filename,
                    mimeType: a.mimeType,
                    content:  await fs.readFile(a.tempPath),
                }))
            );

            const { messageId } = await provider.sendMail({
                to:           job.to,
                cc:           job.cc,
                bcc:          job.bcc,
                subject:      job.subject,
                bodyHtml:     job.bodyHtml,
                bodyText:     job.bodyText,
                inReplyTo:    job.inReplyTo,
                references:   job.references,
                gmailThreadId: job.gmailThreadId,
                attachments:  attachments.length > 0 ? attachments : undefined,
            });

            const threadKey = resolveThreadKey(messageId, job.inReplyTo, job.references ?? []);

            await messageRepository.upsertByMessageId(profileId, messageId, {
                providerMessageId: `sent-${messageId}`,
                inReplyTo:  job.inReplyTo,
                references: job.references ?? [],
                threadKey,
                from:       { address: profile.email, name: profile.displayName },
                to:         job.to.map((a) => ({ address: a })),
                cc:         (job.cc ?? []).map((a) => ({ address: a })),
                subject:    job.subject,
                bodyText:   job.bodyText ?? '',
                bodyHtml:   job.bodyHtml ?? '',
                receivedAt: new Date(),
                tags:       ['sent'],
                jobId:      job.jobId,
            });

            await threadRepository.upsert(threadKey, profileId, {
                subject:            job.subject,
                participantAddress: profile.email,
                receivedAt:         new Date(),
            });

            await Promise.allSettled(
                (job.attachments ?? []).map((a) => fs.unlink(a.tempPath))
            );

            // ── Mark completed ────────────────────────────────────────────────
            await activityRepository.updateStatus(job.jobId, 'completed', {
                endedAt: new Date(),
                summary: { total: 1, succeeded: 1, failed: 0 },
            }).catch(() => {});

            await activityRepository.pushEvent(job.jobId, {
                ts:        new Date(),
                state:     `sent`,
                profileId,
                messageId,
            }).catch(() => {});

            console.log(`[SendJob] ${job.jobId} sent via profile ${profileId} (attempt ${attempt})`);
            return true;

        } catch (err) {
            lastError = err instanceof Error ? err.message : String(err);
            console.error(`[SendJob] ${job.jobId} profile ${profileId} attempt ${attempt} failed: ${lastError}`);

            await activityRepository.pushEvent(job.jobId, {
                ts:        new Date(),
                state:     'failed',
                profileId,
                error:     lastError,
            }).catch(() => {});

            if (attempt < MAX_ATTEMPTS) {
                const backoff = BACKOFF_MS[attempt - 1] ?? 30_000;
                console.log(`[SendJob] Backing off ${backoff}ms before retry`);
                await sleep(backoff);
            }
        }
    }

    console.error(`[SendJob] Profile ${profileId} exhausted ${MAX_ATTEMPTS} attempts`);
    return false;
};

const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms));