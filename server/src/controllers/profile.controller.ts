import { Request, Response } from "express";
import { profileRepository } from "../repositories/profile.repo";
import { ProfileVerifier } from "../services/ProfileVerifier";
import { encryptAppPassword } from "../utils/encryption";
import { IProfile } from "../models/profile.model";

// ─── Add IMAP Profile ─────────────────────────────────────────────────────────

export const addImapProfile = async (
    req: Request,
    res: Response
): Promise<void> => {
    const userId = req.user!.id;

    const {
        email,
        displayName,
        appPassword,
        imapHost,
        imapPort,
        imapSecure,
        smtpHost,
        smtpPort,
        smtpSecure,
    } = req.body;
    console.log(req.body);
    const missing = validateImapProfileInput(req.body);
    if (missing.length > 0) {
        res.status(400).json({
            message: "Missing required fields",
            fields: missing,
        });
        return;
    }

    const existing = await profileRepository.findByEmailAndUser(email, userId);
    if (existing) {
        res.status(409).json({
            message: `A profile for ${email} already exists`,
        });
        return;
    }

    const encryptedPassword = encryptAppPassword(appPassword);
    const parseSecure = (val: unknown): boolean => {
        if (typeof val === "boolean") return val;
        if (val === "false" || val === "0") return false;
        return Boolean(val);
    };

    const imapCreds = {
        email,
        appPassword: encryptedPassword,
        host: imapHost,
        port: Number(imapPort),
        secure: parseSecure(imapSecure),
    };

    const smtpCreds = {
        email,
        appPassword: encryptedPassword,
        host: smtpHost,
        port: Number(smtpPort),
        secure: parseSecure(smtpSecure),
    };

    const verification = await ProfileVerifier.verifyBoth(imapCreds, smtpCreds);

    if (!verification.imap.ok || !verification.smtp.ok) {
        res.status(400).json({
            message:
                "Profile verification failed — credentials or server config is incorrect",
            imap: verification.imap,
            smtp: verification.smtp,
        });
        return;
    }

    const profile = await profileRepository.create({
        userId,
        provider: "imap",
        email,
        displayName: displayName ?? email,
        status: "active",
        appPassword: encryptedPassword,
        imapConfig: {
            host: imapHost,
            port: Number(imapPort),
            secure: parseSecure(imapSecure),
        },
        smtpConfig: {
            host: smtpHost,
            port: Number(smtpPort),
            secure: parseSecure(smtpSecure),
        },
    });

    res.status(201).json({
        message: "IMAP profile added successfully",
        profile: sanitizeProfile(profile),
    });
};

// ─── List Profiles ────────────────────────────────────────────────────────────

export const listProfiles = async (
    req: Request,
    res: Response
): Promise<void> => {
    const userId = req.user!.id;

    const profiles = await profileRepository.findAllByUser(userId);

    res.status(200).json({
        profiles: profiles.map(sanitizeProfile),
    });
};

// ─── Get Single Profile ───────────────────────────────────────────────────────

export const getProfile = async (
    req: Request,
    res: Response
): Promise<void> => {
    const userId = req.user!.id;
    const { profileId } = req.params;

    const profile = await profileRepository.findByIdAndUser(profileId, userId);

    if (!profile) {
        res.status(404).json({ message: "Profile not found" });
        return;
    }

    res.status(200).json({ profile: sanitizeProfile(profile) });
};

// ─── Soft Delete Profile ──────────────────────────────────────────────────────

export const deleteProfile = async (
    req: Request,
    res: Response
): Promise<void> => {
    const userId = req.user!.id;
    const { profileId } = req.params;

    const profile = await profileRepository.findByIdAndUser(profileId, userId);

    if (!profile) {
        res.status(404).json({ message: "Profile not found" });
        return;
    }

    if (profile.status === "inactive") {
        res.status(409).json({ message: "Profile is already inactive" });
        return;
    }

    await profileRepository.updateStatus(profileId, userId, "inactive");

    res.status(200).json({
        message: "Profile deactivated — emails are preserved",
    });
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const validateImapProfileInput = (body: Record<string, unknown>): string[] => {
    const required = [
        "email",
        "appPassword",
        "imapHost",
        "imapPort",
        "smtpHost",
        "smtpPort",
    ];
    return required.filter((field) => !body[field]);
};

const sanitizeProfile = (profile: Partial<IProfile> & { _id?: unknown }) => {
    return {
        id: profile._id,
        provider: profile.provider,
        email: profile.email,
        displayName: profile.displayName,
        status: profile.status,
        imapConfig: profile.imapConfig
            ? {
                  host: profile.imapConfig.host,
                  port: profile.imapConfig.port,
                  secure: profile.imapConfig.secure,
              }
            : undefined,
        smtpConfig: profile.smtpConfig
            ? {
                  host: profile.smtpConfig.host,
                  port: profile.smtpConfig.port,
                  secure: profile.smtpConfig.secure,
              }
            : undefined,
        lastSyncAt: profile.lastSyncAt,
        createdAt: (profile as any).createdAt,
    };
};

// import { Request, Response } from 'express';
// import { profileRepo } from '../repositories/profile.repo';

// export const profileController = {
//   listProfiles: async (_req: Request, res: Response): Promise<void> => {
//     try {
//       const profiles = await profileRepo.findAllActive();
//       res.json(profiles);
//     } catch (err: any) {
//       res.status(500).json({ error: err.message });
//     }
//   },
// };
