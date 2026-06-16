// src/queue/jobs/attachmentJob.ts
//
// Processes PROCESS_ATTACHMENT jobs.
// Each job carries an attachmentId. The worker:
//   1. Claims the attachment (pending_fetch -> fetching) atomically
//   2. Re-fetches the raw bytes via the provider
//   3. Writes to disk via AttachmentService
//   4. Marks the attachment available
//
// On failure, retries with backoff. Exhausted jobs go to DLQ.

import { ConsumeMessage, Channel } from 'amqplib';
import mongoose from 'mongoose';
import { attachmentRepository } from '../../repositories/attachment.repo';
import { profileRepository } from '../../repositories/profile.repo';
import { ProviderFactory } from '../../providers/ProviderFactory';
import { AttachmentService } from '../../services/AttachmentService';
import { QUEUES, DEAD_LETTER_QUEUES } from '../queues';

export interface AttachmentJob {
  jobId:        string;   // unique job ID for dedup / logging
  attachmentId: string;   // IAttachment._id
  profileId:    string;   // needed to build the provider
  messageId:    string;   // needed for providerMessageId lookup
  providerMessageId: string; // provider-scoped message reference
  filename:     string;   // for logging
  attempt:      number;
  maxAttempts:  number;
}

const MAX_ATTEMPTS = 3;
const BACKOFF_MS   = [0, 10_000, 60_000]; // per attempt index (1-based, so index 0 = attempt 1)

export const handleAttachmentJob = async (
  msg: ConsumeMessage,
  channel: Channel
): Promise<void> => {
  let job: AttachmentJob;

  try {
    job = JSON.parse(msg.content.toString()) as AttachmentJob;
  } catch {
    console.error('[AttachmentJob] Malformed message — sending to DLQ');
    channel.nack(msg, false, false);
    return;
  }

  console.log(
    `[AttachmentJob] ${job.jobId} | attachment ${job.attachmentId} | attempt ${job.attempt}/${job.maxAttempts}`
  );

  // Always ack immediately — we manage retry ourselves, same pattern as syncJob
  channel.ack(msg);

  const attachmentObjId = new mongoose.Types.ObjectId(job.attachmentId);

  try {
    // ── 1. Claim atomically ────────────────────────────────────────────────
    // If another worker already claimed it, claimed will be null — bail out.
    const claimed = await attachmentRepository.claimForFetch(attachmentObjId);
    if (!claimed) {
      console.warn(
        `[AttachmentJob] ${job.jobId} | attachment ${job.attachmentId} already claimed or not pending — skipping`
      );
      return;
    }

    // ── 2. Load profile ────────────────────────────────────────────────────
    const profile = await profileRepository.findById(job.profileId);
    if (!profile || profile.status !== 'active') {
      throw new Error(`Profile ${job.profileId} unavailable`);
    }

    // ── 3. Fetch raw bytes from provider ──────────────────────────────────
    const provider = ProviderFactory.create(profile);

    // [Inference] Provider must implement fetchAttachment().
    // This is the only new method needed on the MailProvider interface.
    const buffer = await provider.fetchAttachment({
      providerMessageId: job.providerMessageId,
      filename:          claimed.filename,
      contentId:         claimed.contentId,
    });

    // ── 4. Write to disk (with dedup) ─────────────────────────────────────
    const { storagePath, sha256 } = await AttachmentService.writeToDisk(
      buffer,
      claimed.profileId,
      claimed.messageId,
      claimed.filename
    );

    // ── 5. Mark available ─────────────────────────────────────────────────
    await attachmentRepository.markAvailable(attachmentObjId, storagePath, sha256);

    console.log(
      `[AttachmentJob] ${job.jobId} | attachment ${job.attachmentId} stored at ${storagePath}`
    );

  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(
      `[AttachmentJob] ${job.jobId} | attempt ${job.attempt} failed: ${errMsg}`
    );

    if (job.attempt < (job.maxAttempts ?? MAX_ATTEMPTS)) {
      // Reset back to pending_fetch so next attempt can claim it
      await attachmentRepository.claimForFetch(attachmentObjId).catch(() => {});
      await attachmentRepository.markFailed(attachmentObjId, errMsg).catch(() => {});
      // Actually we need to reset to pending — markFailed is terminal.
      // Reset directly:
      await mongoose.model('Attachment').findByIdAndUpdate(
        attachmentObjId,
        { $set: { status: 'pending_fetch', error: errMsg } }
      ).catch(() => {});

      const backoff = BACKOFF_MS[job.attempt - 1] ?? 60_000;
      console.log(`[AttachmentJob] Retrying in ${backoff}ms`);

      setTimeout(() => {
        const retryPayload: AttachmentJob = { ...job, attempt: job.attempt + 1 };
        channel.sendToQueue(
          QUEUES.PROCESS_ATTACHMENT,
          Buffer.from(JSON.stringify(retryPayload)),
          { persistent: true, contentType: 'application/json', messageId: job.jobId }
        );
      }, backoff);

    } else {
      // Exhausted — mark failed permanently and send to DLQ
      await attachmentRepository.markFailed(attachmentObjId, errMsg).catch(() => {});

      console.error(
        `[AttachmentJob] ${job.jobId} | exhausted retries — sending to DLQ`
      );
      const dlqPayload = { ...job, failedAt: new Date().toISOString(), lastError: errMsg };
      channel.sendToQueue(
        DEAD_LETTER_QUEUES.PROCESS_ATTACHMENT,
        Buffer.from(JSON.stringify(dlqPayload)),
        { persistent: true, contentType: 'application/json' }
      );
    }
  }
};