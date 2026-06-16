// src/queue/jobs/sendJob.ts

import { ConsumeMessage, Channel } from "amqplib";
import { SendMailJob } from "../publisher";
import { profileRepository } from "../../repositories/profile.repo";
import { ProviderFactory } from "../../providers/ProviderFactory";
import { messageRepository } from "../../repositories/message.repo";
import { threadRepository } from "../../repositories/thread.repo";
import { resolveThreadKey } from "../../services/ThreadResolver";
import { QUEUES } from "../queues";
import fs from "fs/promises";

const MAX_ATTEMPTS = 3;
const BACKOFF_MS = [0, 5_000, 30_000];

export const handleSendJob = async (
    msg: ConsumeMessage,
    channel: Channel
): Promise<void> => {
    let job: SendMailJob;
    // top of handleSendJob, before the try/catch
    console.log("[SendJob] RAW message received:", msg.content.toString());
    try {
        job = JSON.parse(msg.content.toString()) as SendMailJob;
    } catch {
        console.error("[SendJob] Malformed message — sending to DLQ");
        channel.nack(msg, false, false);
        return;
    }

    console.log(
        `[SendJob] ${job.jobId} attempt ${job.attempt}/${job.maxAttempts} via profile ${job.profileId}`
    );

    channel.ack(msg); // ack immediately — we manage retry/fallback ourselves

    const sent = await trySendWithFallback(job, channel);

    if (!sent) {
        console.error(
            `[SendJob] ${job.jobId} — all profiles exhausted, sending to DLQ`
        );
        const dlqPayload = { ...job, failedAt: new Date().toISOString() };
        channel.sendToQueue(
            "send_mail.dlq",
            Buffer.from(JSON.stringify(dlqPayload)),
            { persistent: true, contentType: "application/json" }
        );
    }
};

// ─── Fallback Chain ───────────────────────────────────────────────────────────
// Tries primary profile first, then fallbackProfileIds in order.
// Returns true if any profile succeeded.

const trySendWithFallback = async (
    job: SendMailJob,
    channel: Channel
): Promise<boolean> => {
    // Build ordered list: primary first, then fallbacks
    const profileQueue = [job.profileId, ...(job.fallbackProfileIds ?? [])];

    for (const profileId of profileQueue) {
        const success = await attemptSend(job, profileId, channel);
        if (success) return true;
        console.warn(
            `[SendJob] ${job.jobId} — profile ${profileId} failed, trying next`
        );
    }

    return false;
};

const attemptSend = async (
    job: SendMailJob,
    profileId: string,
    channel: Channel
): Promise<boolean> => {
    const profile = await profileRepository.findById(profileId);

    if (!profile || profile.status !== "active") {
        console.warn(`[SendJob] Profile ${profileId} unavailable — skipping`);
        return false;
    }

    let lastError = "";

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            const provider = ProviderFactory.create(profile);

            // ── Deduplication check ────────────────────────────────────────────
            // [Inference] If attempt > 1, the previous attempt may have succeeded
            // but the ACK failed. We check if a sent message with this jobId
            // already exists before sending again.
            const existingSent = await messageRepository.findByJobId(job.jobId);
            if (existingSent) {
                console.warn(
                    `[SendJob] ${job.jobId} already sent (dedup) — skipping`
                );
                return true;
            }

            console.log(
                "[SendJob] Attachments in job:",
                JSON.stringify(job.attachments)
            );

            const attachments = await Promise.all(
                (job.attachments ?? []).map(async (a) => ({
                    filename: a.filename,
                    mimeType: a.mimeType,
                    content: await fs.readFile(a.tempPath),
                }))
            );

            const { messageId } = await provider.sendMail({
                to: job.to,
                cc: job.cc,
                bcc: job.bcc,
                subject: job.subject,
                bodyHtml: job.bodyHtml,
                bodyText: job.bodyText,
                inReplyTo: job.inReplyTo,
                references: job.references,
                gmailThreadId: job.gmailThreadId,
                attachments: attachments.length > 0 ? attachments : undefined,
            });

            // ── Persist sent message ───────────────────────────────────────────
            // const threadKey = resolveThreadKey(
            //     messageId,
            //     job.inReplyTo,
            //     job.references ?? []
            // );

            // await messageRepository.upsert(profileId, `sent-${messageId}`, {
            //     messageId,
            //     inReplyTo: job.inReplyTo,
            //     references: job.references ?? [],
            //     threadKey,
            //     from: { address: profile.email, name: profile.displayName },
            //     to: job.to.map((a) => ({ address: a })),
            //     cc: (job.cc ?? []).map((a) => ({ address: a })),
            //     subject: job.subject,
            //     bodyText: job.bodyText ?? "",
            //     bodyHtml: job.bodyHtml ?? "",
            //     receivedAt: new Date(),
            //     tags: ["sent"],
            //     jobId: job.jobId, // stored for deduplication
            // });

            // await threadRepository.upsert(threadKey, profileId, {
            //     subject: job.subject,
            //     participantAddress: profile.email,
            //     receivedAt: new Date(),
            // });

            await Promise.allSettled(
                (job.attachments ?? []).map((a) => fs.unlink(a.tempPath))
            );

            console.log(
                `[SendJob] ${job.jobId} sent via profile ${profileId} (attempt ${attempt})`
            );
            return true;
        } catch (err) {
            lastError = err instanceof Error ? err.message : String(err);
            console.error(
                `[SendJob] ${job.jobId} profile ${profileId} attempt ${attempt} failed: ${lastError}`
            );

            if (attempt < MAX_ATTEMPTS) {
                const backoff = BACKOFF_MS[attempt - 1] ?? 30_000;
                console.log(`[SendJob] Backing off ${backoff}ms before retry`);
                await sleep(backoff);
            }
        }
    }

    console.error(
        `[SendJob] Profile ${profileId} exhausted ${MAX_ATTEMPTS} attempts`
    );
    return false;
};

const sleep = (ms: number): Promise<void> => {
    return new Promise((resolve) => setTimeout(resolve, ms));
};
