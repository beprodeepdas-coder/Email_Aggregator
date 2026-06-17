import { Request, Response, NextFunction } from "express";
import { ProviderFactory } from "../providers/ProviderFactory";
import { profileRepository } from "../repositories/profile.repo";
import { messageRepository } from "../repositories/message.repo";
import { threadRepository } from "../repositories/thread.repo";
import { resolveThreadKey } from "../services/ThreadResolver";
import { v4 as uuidv4 } from "uuid";
import fs from "fs/promises";
import path from "path";
import { enqueueSendJob } from "../queue/publisher";

const TEMP_UPLOADS = path.resolve(__dirname, "..", "..", "uploads", "temp");

// ─── POST /send ───────────────────────────────────────────────────────────────
// Body: multipart/form-data
// Fields: profileId, to, subject, bodyHtml, cc?, bcc?, inReplyTo?, references?
// Files:  attachments[] (stored for Phase 6 — not processed yet)
interface SendEmailRequest {
    profileId: string;
    to: string;
    subject: string;
    cc?: string;
    bcc?: string;
    bodyHtml?: string;
    bodyText?: string;
    inReplyTo?: string;
    references?: string | string[];
    "references[]"?: string | string[];
    // Gmail-specific: attach sent message to existing Gmail thread
    // Ignored by ImapProvider
    gmailThreadId?: string;
    // attachments fields
    attachments?: {
        filename: string;
        mimeType: string;
        content: Buffer;
    }[];
    fallbackProfileIds: string[];
}

// export const sendMail = async (
//     req: Request,
//     res: Response,
//     next: NextFunction
// ): Promise<void> => {
//     try {
//         if (!req.user) {
//             res.status(401).json({ message: "Unauthorized" });
//             return;
//         }
//         const userId = req.user.id;

//         const {
//             profileId,
//             to,
//             cc,
//             bcc,
//             subject,
//             bodyHtml,
//             bodyText,
//             inReplyTo,
//         } = req.body as SendEmailRequest;

//         // ── Validate required fields ──────────────────────────────────────────
//         if (!profileId || !to || !subject) {
//             res.status(400).json({
//                 message: "profileId, to, and subject are required",
//             });
//             return;
//         }

//         // ── Verify profile belongs to this user ───────────────────────────────
//         const profile = await profileRepository.findByIdAndUser(
//             profileId,
//             userId
//         );
//         if (!profile) {
//             res.status(404).json({ message: "Profile not found" });
//             return;
//         }
//         if (profile.status !== "active") {
//             res.status(400).json({ message: "Profile is not active" });
//             return;
//         }

//         // ── Normalize comma-separated strings → arrays ────────────────────────
//         const toList = splitAddresses(to);
//         const ccList = cc ? splitAddresses(cc) : [];
//         const bccList = bcc ? splitAddresses(bcc) : [];

//         const body = req.body as SendEmailRequest;
//         const raw = body["references[]"] ?? body.references;

//         // 💡 FIXED: Added explicit type mappings/assertions to clear ESLint `any[]` warnings
//         const referenceList: string[] = (() => {
//             if (!raw) return [];
//             if (Array.isArray(raw)) return raw;
//             try {
//                 const parsed = JSON.parse(raw) as unknown;
//                 if (Array.isArray(parsed)) {
//                     return parsed.map((item) => String(item));
//                 }
//             } catch {}
//             return [raw];
//         })();

//         // ── Attachments: accepted but not processed until Phase 6 ─────────────
//         let attachments = [];
//         const files = req.files as Express.Multer.File[] | undefined;
//         if (files && files.length > 0) {
//             // Process uploaded files into buffers for provider
//             attachments =
//                 files?.map((f) => ({
//                     filename: f.originalname,
//                     mimeType: f.mimetype,
//                     content: f.buffer,
//                 })) ?? [];
//         }

//         // ── Get provider and send ─────────────────────────────────────────────
//         const provider = ProviderFactory.create(profile);

//         const { messageId } = await provider.sendMail({
//             to: toList,
//             cc: ccList.length > 0 ? ccList : undefined,
//             bcc: bccList.length > 0 ? bccList : undefined,
//             subject,
//             bodyHtml: bodyHtml || undefined,
//             bodyText: bodyText || undefined,
//             inReplyTo: inReplyTo || undefined,
//             references: referenceList.length > 0 ? referenceList : undefined,
//             attachments: attachments,
//         });

//         // ── Persist sent message to DB ────────────────────────────────────────
//         // Build threading keys so sent messages appear in correct thread
//         const threadKey = resolveThreadKey(
//             messageId,
//             inReplyTo || undefined,
//             referenceList
//         );

//         await messageRepository.upsert(profileId, `sent-${messageId}`, {
//             messageId,
//             inReplyTo: inReplyTo || undefined,
//             references: referenceList,
//             threadKey,
//             from: { address: profile.email, name: profile.displayName },
//             to: toList.map((a) => ({ address: a })),
//             cc: ccList.map((a) => ({ address: a })),
//             subject,
//             bodyText: bodyText || "",
//             bodyHtml: bodyHtml || "",
//             receivedAt: new Date(),
//             tags: ["sent"],
//         });

//         await threadRepository.upsert(threadKey, profileId, {
//             subject,
//             participantAddress: profile.email,
//             receivedAt: new Date(),
//         });

//         console.log("inReplyTo:", inReplyTo);
//         console.log("references:", referenceList);
//         console.log("resolved threadKey:", threadKey);

//         res.status(200).json({ message: "Email sent", messageId });
//     } catch (err) {
//         next(err);
//     }
// };

export const enqueueSendJobHandler = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    
    try {
        if (!req.user) {
            res.status(401).json({ message: "Unauthorized" });
            return;
        }
        const userId = req.user.id;
        const {
            profileId,
            to,
            cc,
            bcc,
            subject,
            bodyHtml,
            bodyText,
            inReplyTo,
            references,
            gmailThreadId,
            fallbackProfileIds,
        } = req.body as SendEmailRequest;

        if (!profileId || !to || !subject) {
            res.status(400).json({
                message: "profileId, to, and subject are required",
            });
            return;
        }

        const profile = await profileRepository.findByIdAndUser(
            profileId,
            userId
        );
        if (!profile) {
            res.status(404).json({ message: "Profile not found" });
            return;
        }
        if (profile.status !== "active") {
            res.status(400).json({ message: "Profile is not active" });
            return;
        }

        const toList = to
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean);
        const ccList = cc
            ? cc
                  .split(",")
                  .map((s: string) => s.trim())
                  .filter(Boolean)
            : [];
        const bccList = bcc
            ? bcc
                  .split(",")
                  .map((s: string) => s.trim())
                  .filter(Boolean)
            : [];

        const raw = req.body["references[]"] ?? references;
        const referenceList: string[] = (() => {
            if (!raw) return [];
            if (Array.isArray(raw)) return raw;
            try {
                const p = JSON.parse(raw);
                if (Array.isArray(p)) return p;
            } catch {}
            return [raw];
        })();

        const fallbackList: string[] = (() => {
            if (!fallbackProfileIds) return [];
            if (Array.isArray(fallbackProfileIds)) return fallbackProfileIds;
            try {
                return JSON.parse(fallbackProfileIds);
            } catch {}
            return [];
        })();

        const files = req.files as Express.Multer.File[] | undefined;
        const attachmentPaths = await Promise.all(
            (files ?? []).map(async (f) => {
                await fs.mkdir(TEMP_UPLOADS, { recursive: true });
                const filePath = path.join(
                    TEMP_UPLOADS,
                    `${uuidv4()}-${f.originalname}`
                );
                await fs.writeFile(filePath, f.buffer);
                return {
                    filename: f.originalname,
                    mimeType: f.mimetype,
                    tempPath: filePath,
                };
            })
        );

        const jobId = (req.headers["x-idempotency-key"] as string) || uuidv4();

        console.log("came to send.controller.ts -- log before pulisher.enqueueSendJob");

        await enqueueSendJob({
            jobId,
            profileId,
            userId: userId.toString(),
            to: toList,
            cc: ccList.length > 0 ? ccList : undefined,
            bcc: bccList.length > 0 ? bccList : undefined,
            subject,
            bodyHtml: bodyHtml || undefined,
            bodyText: bodyText || undefined,
            inReplyTo: inReplyTo || undefined,
            references: referenceList.length > 0 ? referenceList : undefined,
            gmailThreadId: gmailThreadId || undefined,
            fallbackProfileIds: fallbackList,
            maxAttempts: 3,
            attachments: attachmentPaths.length > 0 ? attachmentPaths : undefined,
        });

        res.status(202).json({ message: "Send job queued", jobId });
    } catch (err) {
        next(err);
    }
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const splitAddresses = (raw: string): string[] => {
    return raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
};
