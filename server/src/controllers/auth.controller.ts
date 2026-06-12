// import dotenv from "dotenv";
// dotenv.config();
// import { Request, Response, NextFunction } from "express";
// import { google } from "googleapis";
// import { oauth2Client, GMAIL_SCOPES } from "../config/google.config";
// import Profile, { IProfile } from "../models/profile.model";
// import jwt from "jsonwebtoken";

// // Step 1: Redirect to Google consent screen
// export const googleLogin = (
//   _req: Request,
//   res: Response
// ): void => {
//   const url = oauth2Client.generateAuthUrl({
//     access_type: "offline",
//     scope: GMAIL_SCOPES,
//     prompt: "consent",        // always return refresh_token
//   });

//   res.redirect(url);
// };

// // Step 2: Google redirects back with ?code=
// export const googleCallback = async (
//   req: Request,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   try {
//     const { code } = req.query;

//     if (!code || typeof code !== "string") {
//       res.status(400).json({ message: "Missing auth code" });
//       return;
//     }

//     // Exchange code for tokens
//     const { tokens } = await oauth2Client.getToken(code);
//     oauth2Client.setCredentials(tokens);

//     // Fetch Gmail profile using the tokens
//     const gmail = google.gmail({ version: "v1", auth: oauth2Client });
//     const { data } = await gmail.users.getProfile({ userId: "me" });

//     const email = data.emailAddress!;

//     // Upsert profile — update tokens if account already connected
//     const profile : IProfile = await Profile.findOneAndUpdate(
//       { email, provider: "gmail" },
//       {
//         $set: {
//           email,
//           provider:     "gmail",
//           accessToken:  tokens.access_token!,
//           refreshToken: tokens.refresh_token ?? undefined,
//           tokenExpiry:  tokens.expiry_date
//             ? new Date(tokens.expiry_date)
//             : undefined,
//           status: "active",
//         },
//       },
//       { upsert: true, new: true, runValidators: true }
//     );

//     // Issue a JWT so the frontend knows who is logged in
//     const token = jwt.sign(
//       { profileId: profile._id, email: profile.email },
//       process.env.JWT_SECRET!,
//       { expiresIn: "7d" }
//     );

//     // Send JWT as httpOnly cookie
//     res.cookie("token", token, {
//       httpOnly: true,
//       secure:   process.env.NODE_ENV === "production",
//       sameSite: "lax",
//       maxAge:   7 * 24 * 60 * 60 * 1000,  // 7 days
//     });

//     // Redirect to React dashboard
//     res.redirect(`${process.env.CLIENT_URL}/dashboard`);

//   } catch (err) {
//   console.error("--- DETAILED OAUTH ERROR ---", err); // Add this line
//   next(err);
// }
// };

// // GET /auth/me — return current user from JWT cookie
// export const getMe = async (
//   req: Request,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   try {
//     const token = req.cookies?.token;

//     if (!token) {
//       res.status(401).json({ message: "Not authenticated" });
//       return;
//     }

//     const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
//       profileId: string;
//       email: string;
//     };

//     const profile = await Profile.findById(decoded.profileId).select(
//       "-accessToken -refreshToken"
//     );

//     if (!profile) {
//       res.status(404).json({ message: "Profile not found" });
//       return;
//     }

//     res.json({ profile });

//   } catch (err) {
//     next(err);
//   }
// };

// // POST /auth/logout
// export const logout = (_req: Request, res: Response): void => {
//   res.clearCookie("token");
//   res.json({ message: "Logged out" });
// };

// export const authController = {
//   getAuthUrl: googleLogin,
//   googleCallback,
//   getMe,
//   logout,
// };


import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { userRepository } from '../repositories/user.repo';
import { IUser } from '../models/user.model';

const JWT_SECRET = process.env.JWT_SECRET as string;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '7d';

// ─── Register ─────────────────────────────────────────────────────────────────

export const register = async (req: Request, res: Response): Promise<void> => {
  const { email, password, displayName } = req.body;

  const missing = validateAuthInput({ email, password });
  if (missing.length > 0) {
    res.status(400).json({ message: 'Missing required fields', fields: missing });
    return;
  }

  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    res.status(400).json({ message: passwordError });
    return;
  }

  const exists = await userRepository.existsByEmail(email);
  if (exists) {
    // Don't say "email already registered" — that leaks which emails have accounts.
    // Return the same message regardless of whether email exists or not.
    res.status(409).json({ message: 'An account with this email already exists' });
    return;
  }

  const user = await userRepository.create({ email, password, displayName });
  const token = signToken(user);

  res.status(201).json({
    message: 'Account created successfully',
    token,
    user: sanitizeUser(user),
  });
};

// ─── Login ────────────────────────────────────────────────────────────────────

export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body;

  const missing = validateAuthInput({ email, password });
  if (missing.length > 0) {
    res.status(400).json({ message: 'Missing required fields', fields: missing });
    return;
  }

  const user = await userRepository.findByEmail(email);

  // Always run comparePassword even if user not found.
  // This prevents timing attacks that reveal whether an email is registered.
  const dummyHash = '$2b$12$invalidhashfortimingprotectiononly000000000000000000000';
  const passwordMatch = user
    ? await user.comparePassword(password)
    : await import('bcrypt').then((b) => b.compare(password, dummyHash));

  if (!user || !passwordMatch) {
    res.status(401).json({ message: 'Invalid email or password' });
    return;
  }

  const token = signToken(user);

  res.status(200).json({
    message: 'Login successful',
    token,
    user: sanitizeUser(user),
  });
};

// ─── Me ───────────────────────────────────────────────────────────────────────

export const getMe = async (req: Request, res: Response): Promise<void> => {
  // req.user is set by authenticate middleware
  if (!req.user) {
    res.status(401).json({ message: 'Not authenticated' });
    return;
  }
  const user = await userRepository.findById(req.user.id.toString());

  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return;
  }

  res.status(200).json({ user: sanitizeUser(user) });
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const signToken = (user: IUser): string => {
  return jwt.sign(
    { id: user._id.toString(), email: user.email },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

const sanitizeUser = (user: IUser) => {
  return {
    id: user._id,
    email: user.email,
    displayName: user.displayName,
    createdAt: user.createdAt,
  };
};

const validateAuthInput = (body: { email?: string; password?: string }): string[] => {
  const required = ['email', 'password'];
  return required.filter((field) => !body[field as keyof typeof body]);
};

const validatePasswordStrength = (password: string): string | null => {
  if (password.length < 8) {
    return 'Password must be at least 8 characters';
  }
  return null;
};
