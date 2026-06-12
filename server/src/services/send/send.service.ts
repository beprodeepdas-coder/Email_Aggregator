import { google } from "googleapis";
import fs from "fs";
import mongoose from "mongoose";
import { profileRepo } from "../../repositories/profile.repo";
import { messageRepo } from "../../repositories/message.repo";
import { attachmentRepo } from "../../repositories/attachment.repo";
import { SendMailDto } from "../../dtos/sendMail.dto";

const BOUNDARY = "email_aggregator_boundary";
const ONE_MB = 1 * 1024 * 1024;

const buildRawEmail = (
    from: string,
    dto: SendMailDto,
    files: Express.Multer.File[]
): string => {
    const CRLF = "\r\n";

    const headers = [
        `From: ${from}`,
        `To: ${dto.to}`,
        dto.cc ? `Cc: ${dto.cc}` : null,
        dto.bcc ? `Bcc: ${dto.bcc}` : null,
        `Subject: ${dto.subject}`,
        `MIME-Version: 1.0`,
    ]
        .filter(Boolean)
        .join(CRLF);

    if (files.length === 0) {
        return [
            headers,
            `Content-Type: text/html; charset="UTF-8"`,
            "",
            dto.bodyHtml,
        ].join(CRLF);
    }

    const parts: string[] = [];

    parts.push(
        [
            `--${BOUNDARY}`,
            `Content-Type: text/html; charset="UTF-8"`,
            `Content-Transfer-Encoding: 7bit`,
            "",
            dto.bodyHtml,
        ].join(CRLF)
    );

    for (const file of files) {
        const fileData = fs.readFileSync(file.path);
        const chunked =
            fileData
                .toString("base64")
                .match(/.{1,76}/g)
                ?.join(CRLF) ?? "";

        parts.push(
            [
                `--${BOUNDARY}`,
                `Content-Type: ${file.mimetype}; name="${file.originalname}"`,
                `Content-Transfer-Encoding: base64`,
                `Content-Disposition: attachment; filename="${file.originalname}"`,
                "",
                chunked,
            ].join(CRLF)
        );
    }

    return [
        headers,
        `Content-Type: multipart/mixed; boundary="${BOUNDARY}"`,
        "",
        ...parts,
        `--${BOUNDARY}--`,
    ].join(CRLF);
};

export const sendService = {
    send: async (dto: SendMailDto, files: Express.Multer.File[] = []) => {
        const profile = await profileRepo.findById(dto.profileId);
        if (!profile) throw new Error("Profile not found");

        const oauth2Client = new google.auth.OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            process.env.GOOGLE_REDIRECT_URI
        );

        oauth2Client.setCredentials({
            access_token: profile.accessToken,
            refresh_token: profile.refreshToken,
        });

        const gmail = google.gmail({ version: "v1", auth: oauth2Client });

        const rawEmail = buildRawEmail(profile.email, dto, files);
        const encodedEmail = Buffer.from(rawEmail)
            .toString("base64")
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");

        const response = await gmail.users.messages.send({
            userId: "me",
            requestBody: { raw: encodedEmail },
        });

        const gmailMessageId = response.data.id || "";

        // Save sent message to MongoDB
        const savedMessage = await messageRepo.upsert(
            dto.profileId,
            gmailMessageId,
            {
                threadId: response.data.threadId || gmailMessageId,
                subject: dto.subject,
                from: profile.email,
                to: dto.to.split(",").map((s) => s.trim()),
                date: new Date(),
                snippet: dto.bodyHtml.replace(/<[^>]+>/g, "").slice(0, 100),
                bodyHtml: dto.bodyHtml,
                bodyPlain: dto.bodyHtml.replace(/<[^>]+>/g, ""),
                tags: ["sent"],
                isRead: true,
            }
        );

        // Save attachment metadata to MongoDB
        for (const file of files) {
            const fileData = fs.readFileSync(file.path);

            await attachmentRepo.create({
                messageId: savedMessage!._id as mongoose.Types.ObjectId,
                profileId: profile._id as mongoose.Types.ObjectId,
                filename: file.originalname,
                mimeType: file.mimetype,
                size: file.size,
                disposition: "attachment",
                // Store inline only if < 1MB (per PRD §4)
                inlineData:
                    file.size < ONE_MB
                        ? fileData.toString("base64")
                        : undefined,
            });
        }

        // Clean up temp files from disk
        for (const file of files) {
            fs.unlink(file.path, () => {});
        }

        return { success: true, messageId: gmailMessageId };
    },
};
