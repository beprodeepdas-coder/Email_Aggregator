// src/worker.ts

import * as dotenv from "dotenv";
if (!process.env.NODE_ENV) {
    dotenv.config({ path: `.env.production` });
} else {
    dotenv.config({ path: `.env.${process.env.NODE_ENV}` });
}

import mongoose from "mongoose";
import { connectQueue, closeQueue } from "./queue/connection";
import { QUEUES } from "./queue/queues";
import { handleSyncJob } from "./queue/jobs/syncJob";
import { handleSendJob } from "./queue/jobs/sendJob";
import { handleAttachmentJob } from "./queue/jobs/attachmentJob";
import { registerConsumer } from "./queue/consumer";
import { attachmentRepository } from "./repositories/attachment.repo";
import { AttachmentService } from "./services/AttachmentService";

const startWorker = async () => {
    console.log("[Worker] Starting...");

    await mongoose.connect(
        process.env.CONNECTION_URI || "mongodb://localhost:27017/email_aggregator"
    );
    console.log("[Worker] MongoDB connected");

    // ── Startup cleanup ────────────────────────────────────────────────────
    // Any attachment stuck in 'fetching' from a previous crashed worker run
    // must be reset to 'pending_fetch' so this worker can pick them up.
    // [Inference] This is expected to be safe because only one worker process
    // runs at a time. If you scale to multiple workers, this needs a distributed
    // lock or a startup-leader election instead.
    const resetResult = await attachmentRepository.resetStuckFetching();
    if (resetResult.modifiedCount > 0) {
        console.log(
            `[Worker] Reset ${resetResult.modifiedCount} stuck attachment(s) from 'fetching' -> 'pending_fetch'`
        );
    }

    // ── Ensure uploads directory exists ───────────────────────────────────
    await AttachmentService.ensureUploadsRoot();
    console.log("[Worker] Uploads root verified");

    const channel = await connectQueue();
    console.log("[Worker] RabbitMQ connected");

    registerConsumer(channel, QUEUES.SYNC_MAIL,          handleSyncJob);
    registerConsumer(channel, QUEUES.SEND_MAIL,          handleSendJob);
    registerConsumer(channel, QUEUES.PROCESS_ATTACHMENT, handleAttachmentJob);

    console.log("[Worker] Listening on queues:", Object.values(QUEUES).join(", "));

    const shutdown = async (signal: string) => {
        console.log(`[Worker] ${signal} received — shutting down`);
        await closeQueue();
        await mongoose.disconnect();
        process.exit(0);
    };

    process.on("SIGINT",  () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
};

startWorker().catch((err) => {
    console.error("[Worker] Fatal startup error:", err);
    process.exit(1);
});