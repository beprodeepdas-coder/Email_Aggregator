import dotenv from "dotenv";
dotenv.config();
import { Request, Response, NextFunction } from "express";
import { google } from "googleapis";
import { oauth2Client, GMAIL_SCOPES } from "../config/google.config";
import Profile, { IProfile } from "../models/profile.model";
import jwt from "jsonwebtoken";

// Step 1: Redirect to Google consent screen
export const googleLogin = (
  _req: Request,
  res: Response
): void => {
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: GMAIL_SCOPES,
    prompt: "consent",        // always return refresh_token
  });

  res.redirect(url);
};

// Step 2: Google redirects back with ?code=
export const googleCallback = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { code } = req.query;

    if (!code || typeof code !== "string") {
      res.status(400).json({ message: "Missing auth code" });
      return;
    }

    // Exchange code for tokens
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // Fetch Gmail profile using the tokens
    const gmail = google.gmail({ version: "v1", auth: oauth2Client });
    const { data } = await gmail.users.getProfile({ userId: "me" });

    const email = data.emailAddress!;

    // Upsert profile — update tokens if account already connected
    const profile : IProfile = await Profile.findOneAndUpdate(
      { email, provider: "gmail" },
      {
        $set: {
          email,
          provider:     "gmail",
          accessToken:  tokens.access_token!,
          refreshToken: tokens.refresh_token ?? undefined,
          tokenExpiry:  tokens.expiry_date
            ? new Date(tokens.expiry_date)
            : undefined,
          status: "active",
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    // Issue a JWT so the frontend knows who is logged in
    const token = jwt.sign(
      { profileId: profile._id, email: profile.email },
      process.env.JWT_SECRET!,
      { expiresIn: "7d" }
    );

    // Send JWT as httpOnly cookie
    res.cookie("token", token, {
      httpOnly: true,
      secure:   process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge:   7 * 24 * 60 * 60 * 1000,  // 7 days
    });

    // Redirect to React dashboard
    res.redirect(`${process.env.CLIENT_URL}/dashboard`);

  } catch (err) {
  console.error("--- DETAILED OAUTH ERROR ---", err); // Add this line
  next(err);
}
};

// GET /auth/me — return current user from JWT cookie
export const getMe = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = req.cookies?.token;

    if (!token) {
      res.status(401).json({ message: "Not authenticated" });
      return;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
      profileId: string;
      email: string;
    };

    const profile = await Profile.findById(decoded.profileId).select(
      "-accessToken -refreshToken"
    );

    if (!profile) {
      res.status(404).json({ message: "Profile not found" });
      return;
    }

    res.json({ profile });

  } catch (err) {
    next(err);
  }
};

// POST /auth/logout
export const logout = (_req: Request, res: Response): void => {
  res.clearCookie("token");
  res.json({ message: "Logged out" });
};

export const authController = {
  getAuthUrl: googleLogin,
  googleCallback,
  getMe,
  logout,
};
