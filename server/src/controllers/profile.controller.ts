// src/controllers/profile.controller.ts

import { Request, Response } from 'express';
import { profileRepository } from '../repositories/profile.repo';
import { ProfileVerifier } from '../services/ProfileVerifier';
import { encryptAppPassword } from '../utils/encryption';
import { IProfile } from '../models/profile.model';
import mongoose from 'mongoose';

// ─── Add IMAP Profile ─────────────────────────────────────────────────────────

export const addImapProfile = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;

    const {
        email, displayName, appPassword,
        imapHost, imapPort, imapSecure,
        smtpHost, smtpPort, smtpSecure,
    } = req.body;

    const missing = validateImapProfileInput(req.body);
    if (missing.length > 0) {
        res.status(400).json({ message: 'Missing required fields', fields: missing });
        return;
    }

    const existing = await profileRepository.findByEmailAndUser(email, userId);
    if (existing) {
        res.status(409).json({ message: `A profile for ${email} already exists` });
        return;
    }

    const encryptedPassword = encryptAppPassword(appPassword);
    const parseSecure = (val: unknown): boolean => {
        if (typeof val === 'boolean') return val;
        if (val === 'false' || val === '0') return false;
        return Boolean(val);
    };

    const imapCreds = {
        email, appPassword: encryptedPassword,
        host: imapHost, port: Number(imapPort), secure: parseSecure(imapSecure),
    };
    const smtpCreds = {
        email, appPassword: encryptedPassword,
        host: smtpHost, port: Number(smtpPort), secure: parseSecure(smtpSecure),
    };

    const verification = await ProfileVerifier.verifyBoth(imapCreds, smtpCreds);
    if (!verification.imap.ok || !verification.smtp.ok) {
        res.status(400).json({
            message: 'Profile verification failed — credentials or server config is incorrect',
            imap: verification.imap,
            smtp: verification.smtp,
        });
        return;
    }

    const profile = await profileRepository.create({
        userId,
        provider: 'imap',
        email,
        displayName: displayName ?? email,
        status: 'active',
        appPassword: encryptedPassword,
        imapConfig: { host: imapHost, port: Number(imapPort), secure: parseSecure(imapSecure) },
        smtpConfig: { host: smtpHost, port: Number(smtpPort), secure: parseSecure(smtpSecure) },
    });

    res.status(201).json({ message: 'IMAP profile added successfully', profile: sanitizeProfile(profile) });
};

// ─── List Profiles ────────────────────────────────────────────────────────────

export const listProfiles = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const profiles = await profileRepository.findAllByUser(userId);
    res.status(200).json({ profiles: profiles.map(sanitizeProfile) });
};

// ─── Get Single Profile ───────────────────────────────────────────────────────

export const getProfile = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { profileId } = req.params;

    const profile = await profileRepository.findByIdAndUser(profileId, userId);
    if (!profile) {
        res.status(404).json({ message: 'Profile not found' });
        return;
    }

    res.status(200).json({ profile: sanitizeProfile(profile) });
};

// ─── Soft Delete Profile ──────────────────────────────────────────────────────

export const deleteProfile = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { profileId } = req.params;

    const profile = await profileRepository.findByIdAndUser(profileId, userId);
    if (!profile) {
        res.status(404).json({ message: 'Profile not found' });
        return;
    }
    if (profile.status === 'inactive') {
        res.status(409).json({ message: 'Profile is already inactive' });
        return;
    }

    await profileRepository.updateStatus(profileId, userId, 'inactive');
    res.status(200).json({ message: 'Profile deactivated — emails are preserved' });
};

// ─── Update Fallback Chain ────────────────────────────────────────────────────
// PATCH /profiles/:profileId/fallbacks
// Body: { fallbackProfileIds: string[] }  — ordered list, primary profile not included
//
// Validates:
//   - All IDs must belong to the same user
//   - A profile cannot be its own fallback
//   - Max 5 fallbacks to prevent infinite chains

export const updateFallbacks = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { profileId } = req.params;
    const { fallbackProfileIds } = req.body;

    if (!Array.isArray(fallbackProfileIds)) {
        res.status(400).json({ message: 'fallbackProfileIds must be an array' });
        return;
    }

    if (fallbackProfileIds.length > 5) {
        res.status(400).json({ message: 'Maximum 5 fallback profiles allowed' });
        return;
    }

    // Validate no self-reference
    if (fallbackProfileIds.includes(profileId)) {
        res.status(400).json({ message: 'A profile cannot be its own fallback' });
        return;
    }

    // Validate all IDs are valid ObjectIds
    const allValid = fallbackProfileIds.every((id: string) =>
        mongoose.Types.ObjectId.isValid(id)
    );
    if (!allValid) {
        res.status(400).json({ message: 'One or more invalid profile IDs' });
        return;
    }

    // Verify primary profile belongs to user
    const primary = await profileRepository.findByIdAndUser(profileId, userId);
    if (!primary) {
        res.status(404).json({ message: 'Profile not found' });
        return;
    }

    // Verify all fallback profiles belong to same user
    const fallbackProfiles = await Promise.all(
        fallbackProfileIds.map((id: string) => profileRepository.findByIdAndUser(id, userId))
    );

    const missingProfile = fallbackProfiles.find((p) => !p);
    if (missingProfile !== undefined) {
        res.status(404).json({ message: 'One or more fallback profiles not found or do not belong to you' });
        return;
    }

    // Persist
    await profileRepository.updateFallbacks(
        profileId,
        userId,
        fallbackProfileIds.map((id: string) => new mongoose.Types.ObjectId(id))
    );

    res.status(200).json({ message: 'Fallback chain updated' });
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const validateImapProfileInput = (body: Record<string, unknown>): string[] => {
    const required = ['email', 'appPassword', 'imapHost', 'imapPort', 'smtpHost', 'smtpPort'];
    return required.filter((field) => !body[field]);
};

const sanitizeProfile = (profile: Partial<IProfile> & { _id?: unknown }) => ({
    id:          profile._id,
    provider:    profile.provider,
    email:       profile.email,
    displayName: profile.displayName,
    status:      profile.status,
    imapConfig:  profile.imapConfig
        ? { host: profile.imapConfig.host, port: profile.imapConfig.port, secure: profile.imapConfig.secure }
        : undefined,
    smtpConfig:  profile.smtpConfig
        ? { host: profile.smtpConfig.host, port: profile.smtpConfig.port, secure: profile.smtpConfig.secure }
        : undefined,
    lastSyncAt:      profile.lastSyncAt,
    createdAt:       (profile as any).createdAt,
    // Return fallback IDs as strings for the frontend
    fallbackProfiles: (profile.fallbackProfiles ?? []).map((id) => id.toString()),
});