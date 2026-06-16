// src/queue/jobs/syncJob.ts

import { ConsumeMessage, Channel } from "amqplib";
import { SyncMailJob } from "../publisher";
import { profileRepository } from "../../repositories/profile.repo";
import { ProviderFactory } from "../../providers/ProviderFactory";
import { QUEUES } from "../queues";

const MAX_ATTEMPTS = 3;
const BACKOFF_MS = [0, 5_000, 30_000]; // per attempt index (0-based)

export const handleSyncJob = async (
    msg: ConsumeMessage,
    channel: Channel
): Promise<void> => {
    let job: SyncMailJob;

    try {
        job = JSON.parse(msg.content.toString()) as SyncMailJob;
    } catch {
        console.error("[SyncJob] Malformed message — sending to DLQ");
        channel.nack(msg, false, false);
        return;
    }

    console.log(
        `[SyncJob] ${job.jobId} attempt ${job.attempt}/${job.maxAttempts}`
    );

    try {
        const profile = await profileRepository.findById(job.profileId);

        if (!profile || profile.status !== "active") {
            console.warn(
                `[SyncJob] Profile ${job.profileId} unavailable — discarding`
            );
            channel.ack(msg);
            return;
        }

        const provider = ProviderFactory.create(profile);
        const result = await provider.syncMessages({
            fromDate: job.fromDate,
            toDate: job.toDate,
        });
        const date = new Date();
        await profileRepository.updateLastSyncAt(job.profileId, date);

        console.log(
            `[SyncJob] ${job.jobId} done — synced: ${result.synced}, failed: ${result.failed}`
        );
        channel.ack(msg);
    } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.error(
            `[SyncJob] ${job.jobId} attempt ${job.attempt} failed: ${errMsg}`
        );

        channel.ack(msg); // always ack — we manage retry ourselves

        if (job.attempt < (job.maxAttempts ?? MAX_ATTEMPTS)) {
            const backoff = BACKOFF_MS[job.attempt - 1] ?? 30_000;
            console.log(`[SyncJob] Retrying in ${backoff}ms`);

            setTimeout(() => {
                const retryPayload: SyncMailJob = {
                    ...job,
                    attempt: job.attempt + 1,
                };
                channel.sendToQueue(
                    QUEUES.SYNC_MAIL,
                    Buffer.from(JSON.stringify(retryPayload)),
                    {
                        persistent: true,
                        contentType: "application/json",
                        messageId: job.jobId,
                    }
                );
            }, backoff);
        } else {
            // Exhausted — publish to DLQ manually with failure context
            console.error(
                `[SyncJob] ${job.jobId} exhausted retries — publishing to DLQ`
            );
            const dlqPayload = {
                ...job,
                failedAt: new Date().toISOString(),
                lastError: errMsg,
            };
            channel.sendToQueue(
                "sync_mail.dlq",
                Buffer.from(JSON.stringify(dlqPayload)),
                { persistent: true, contentType: "application/json" }
            );
        }
    }
};
