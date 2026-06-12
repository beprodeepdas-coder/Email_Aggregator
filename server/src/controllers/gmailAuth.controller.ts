import { Request, Response, NextFunction } from 'express';
import { google } from 'googleapis';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { profileRepository } from '../repositories/profile.repo';
import { userRepository } from '../repositories/user.repo';

// Import your centralized Google configuration 
// (Adjust the relative path below if your config file is located elsewhere)
import { createOAuthClient, GMAIL_SCOPES } from '../config/google.config';
const oauth2Client = createOAuthClient();

const JWT_SECRET = process.env.JWT_SECRET as string;

// ─── Step 1: Initiate OAuth ───────────────────────────────────────────────────
// GET /api/auth/gmail
// Requires: Bearer token in Authorization header (user must be logged in)

export const initiateGmailOAuth = async (
  req: Request,
  res: Response
): Promise<void> => { 
  const userId =  await req.user!.id;

  // Encode userId into state so the callback knows who to attach the profile to.
  // Sign it so it can't be tampered with.
  const state = jwt.sign(
    { userId: userId.toString() },
    JWT_SECRET,
    { expiresIn: '10m' } // OAuth flow should complete well within 10 minutes
  );

  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: GMAIL_SCOPES,
    prompt: 'consent', // always return refresh_token
    state,
  });

  res.json({ url });
  // We return the URL instead of redirecting directly.
  // The frontend opens it — either in a new tab or a popup.
};

// ─── Step 2: OAuth Callback ───────────────────────────────────────────────────
// GET /api/auth/gmail/callback
// Called by Google — no auth middleware on this route

const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';

export const gmailOAuthCallback = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { code, state, error } = req.query;

    // User denied access on Google's consent screen
    if (error) {
      res.redirect(
        `${clientUrl}/dashboard?error=gmail_denied`
      );
      return;
    }

    if (!code || typeof code !== 'string') {
      res.redirect(
        `${clientUrl}/dashboard?error=missing_code`
      );
      return;
    }

    if (!state || typeof state !== 'string') {
      res.redirect(
        `${clientUrl}/dashboard?error=invalid_state`
      );
      return;
    }

    // ── Verify state ────────────────────────────────────────────────────────
    let userId: Types.ObjectId;
    try {
      const decoded = jwt.verify(state, JWT_SECRET) as { userId: string };
      if (!Types.ObjectId.isValid(decoded.userId)) {
        throw new Error('Invalid userId in state');
      }
      userId = new Types.ObjectId(decoded.userId);
    } catch {
      res.redirect(
        `${clientUrl}/dashboard?error=invalid_state`
      );
      return;
    }

    // ── Verify user still exists ────────────────────────────────────────────
    const user = await userRepository.findById(userId.toString());
    if (!user) {
      res.redirect(
        `${clientUrl}/dashboard?error=user_not_found`
      );
      return;
    }

    // ── Exchange code for tokens ────────────────────────────────────────────
    // Using the imported centralized oauth2Client
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    if (!tokens.access_token) {
      res.redirect(
        `${clientUrl}/dashboard?error=no_access_token`
      );
      return;
    }

    // ── Fetch Gmail profile ─────────────────────────────────────────────────
    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
    const { data } = await gmail.users.getProfile({ userId: 'me' });

    if (!data.emailAddress) {
      res.redirect(
        `${clientUrl}/dashboard?error=no_email`
      );
      return;
    }

    const email = data.emailAddress;

    // ── Duplicate check ─────────────────────────────────────────────────────
    const existing = await profileRepository.findByEmailAndUser(email, userId);
    if (existing && existing.status === 'active') {
      res.redirect(
        `${clientUrl}/dashboard?error=already_connected&email=${email}`
      );
      return;
    }

    // ── Upsert Gmail profile ────────────────────────────────────────────────
    await profileRepository.upsertGmail(userId, email, {
      displayName: email,
      status: 'active',
      credentials: {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token ?? undefined,
        expiresAt: tokens.expiry_date
          ? new Date(tokens.expiry_date)
          : undefined,
      },
    });

    res.redirect(`${clientUrl}/dashboard?gmail=connected`);

  } catch (err) {
    next(err);
  }
};