// src/queue/publisher.ts

import { getChannel } from "./connection";
import { AttachmentJob } from "./jobs/attachmentJob";
import { QUEUES } from "./queues";

// ─── Job Payloads ─────────────────────────────────────────────────────────────

export interface SyncMailJob {
    jobId: string;
    profileId: string;
    userId: string;
    attempt: number;
    maxAttempts: number;
}

export interface SendMailJob {
    jobId: string;
    profileId: string;
    userId: string;
    to: string[];
    cc?: string[];
    bcc?: string[];
    subject: string;
    bodyHtml?: string;
    bodyText?: string;
    inReplyTo?: string;
    references?: string[];
    gmailThreadId?: string;
    attempt: number;
    maxAttempts: number;
    fallbackProfileIds: string[];
    attachments?: {
        filename: string;
        mimeType: string;
        tempPath: string;
    }[];
}

// ─── Publisher ────────────────────────────────────────────────────────────────

export const publisher = {
    enqueueSyncJob: async (
        job: Omit<SyncMailJob, "attempt">
    ): Promise<void> => {
        const ch = await getChannel();
        const payload: SyncMailJob = { ...job, attempt: 1 };

        ch.sendToQueue(QUEUES.SYNC_MAIL, Buffer.from(JSON.stringify(payload)), {
            persistent: true,
            contentType: "application/json",
            messageId: job.jobId,
        });

        console.log(
            `[Publisher] Enqueued sync job ${job.jobId} for profile ${job.profileId}`
        );
    },

    // enqueueSendJob: async (
    //     job: Omit<SendMailJob, "attempt">
    // ): Promise<void> => {
    //     const ch = await getChannel();
    //     const payload: SendMailJob = { ...job, attempt: 1 };

    //     ch.sendToQueue(QUEUES.SEND_MAIL, Buffer.from(JSON.stringify(payload)), {
    //         persistent: true,
    //         contentType: "application/json",
    //         messageId: job.jobId,
    //     });

    //     console.log(
    //         `[Publisher] Enqueued send job ${job.jobId} for profile ${job.profileId}`
    //     );
    // },
};

export const enqueueSendJob = async (
    job: Omit<SendMailJob, "attempt">
): Promise<void> => {
    const ch = await getChannel();
    const payload: SendMailJob = { ...job, attempt: 1 };

    ch.sendToQueue(QUEUES.SEND_MAIL, Buffer.from(JSON.stringify(payload)), {
        persistent: true,
        contentType: "application/json",
        messageId: job.jobId,
    });

    console.log(
        `[Publisher] Enqueued send job ${job.jobId} for profile ${job.profileId}`
    );
};

export const publishAttachmentJob = async (
    job: AttachmentJob
): Promise<void> => {
    const ch = await getChannel();

    ch.sendToQueue(
        QUEUES.PROCESS_ATTACHMENT,
        Buffer.from(JSON.stringify(job)),
        {
            persistent: true,
            contentType: "application/json",
            messageId: job.jobId,
        }
    );

    console.log(
        `[Publisher] Enqueued attachment job ${job.jobId} for attachment ${job.attachmentId}`
    );
};
