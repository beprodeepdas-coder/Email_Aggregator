import { Request, Response } from "express";
import { gmailService } from "../services/sync/gmail.service";
import { messageRepo } from "../repositories/message.repo";
import { attachmentRepo } from "../repositories/attachment.repo";

export const mailController = {
    sync: async (req: Request, res: Response): Promise<void> => {
        try {
            const { profileId } = req.params;
            const result = await gmailService.fetchAndStore(profileId);
            res.json(result);
        } catch (err: any) {
            res.status(500).json({ error: err.message });
        }
    },

    listMessages: async (req: Request, res: Response): Promise<void> => {
        try {
            const { profileId } = req.params;
            const { limit = "50", skip = "0", tag, q } = req.query;

            let messages;
            if (q) messages = await messageRepo.search(profileId, q as string);
            else if (tag)
                messages = await messageRepo.findByTag(
                    profileId,
                    tag as string
                );
            else
                messages = await messageRepo.findByProfile(
                    profileId,
                    +limit,
                    +skip
                );

            res.json({ messages });
        } catch (err: any) {
            res.status(500).json({ error: err.message });
        }
    },

    getMessageById: async (req: Request, res: Response): Promise<void> => {
        try {
            const { messageId } = req.params;
            const message = await messageRepo.findById(messageId);
            if (!message) {
                res.status(404).json({ error: "Not found" });
                return;
            }
            res.json(message);
        } catch (err: any) {
            res.status(500).json({ error: err.message });
        }
    },
    getAttachments: async (req: Request, res: Response): Promise<void> => {
        try {
            const { messageId } = req.params;
            const attachments = await attachmentRepo.findByMessageId(messageId);
            res.json({ attachments });
        } catch (err: any) {
            res.status(500).json({ error: err.message });
        }
    },
};
