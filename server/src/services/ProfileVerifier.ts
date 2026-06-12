import { ImapFlow, ImapFlowOptions } from "imapflow";
import nodemailer from "nodemailer";
import { decryptAppPassword } from "../utils/encryption";

export interface ImapCredentials {
    email: string;
    appPassword: string; // encrypted — will be decrypted internally
    host: string;
    port: number;
    secure: boolean;
}

export interface SmtpCredentials {
    email: string;
    appPassword: string; // encrypted — will be decrypted internally
    host: string;
    port: number;
    secure: boolean;
}

export interface VerificationResult {
    imap: { ok: boolean; error?: string };
    smtp: { ok: boolean; error?: string };
}

export class ProfileVerifier {
    /**
     * Verifies both IMAP and SMTP credentials independently.
     * Returns a result object — never throws.
     * Callers decide whether to reject based on the result.
     */
    static async verifyBoth(
        imap: ImapCredentials,
        smtp: SmtpCredentials
    ): Promise<VerificationResult> {
        // Run both in parallel — no reason to wait for IMAP before testing SMTP
        const [imapResult, smtpResult] = await Promise.all([
            ProfileVerifier.verifyImap(imap),
            ProfileVerifier.verifySmtp(smtp),
        ]);

        return { imap: imapResult, smtp: smtpResult };
    }

    static async verifyImap(
        creds: ImapCredentials
    ): Promise<{ ok: boolean; error?: string }> {
        const decrypted = decryptAppPassword(creds.appPassword);

        const options: ImapFlowOptions = {
            host: creds.host,
            port: creds.port,
            secure: creds.secure,
            auth: {
                user: creds.email,
                pass: decrypted,
            },
            tls: {
                rejectUnauthorized: process.env.NODE_ENV === "production", // ← add this
            },
            connectionTimeout: 10000,
            greetingTimeout: 5000,
            socketTimeout: 10000,
            logger: false,
        };

        const client = new ImapFlow(options);

        try {
            await client.connect();
            return { ok: true };
        } catch (err) {
            return { ok: false, error: ProfileVerifier.classifyImapError(err) };
        } finally {
            await client.logout().catch(() => {
                /* ignore logout errors */
            });
        }
    }

    static async verifySmtp(
        creds: SmtpCredentials
    ): Promise<{ ok: boolean; error?: string }> {
        const decrypted = decryptAppPassword(creds.appPassword);

        const transporter = nodemailer.createTransport({
            host: creds.host,
            port: creds.port,
            secure: creds.secure,
            auth: {
                user: creds.email,
                pass: decrypted,
            },
            // Critical: Nodemailer does NOT enforce a timeout by default.
            // Without this, verify() can hang for 60+ seconds on a bad host.
            connectionTimeout: 10000,
            greetingTimeout: 5000,
            socketTimeout: 10000,
        });

        try {
            await transporter.verify();
            return { ok: true };
        } catch (err) {
            return { ok: false, error: ProfileVerifier.classifySmtpError(err) };
        } finally {
            transporter.close();
        }
    }

    // ─── Error Classification ─────────────────────────────────────────────────

    /**
     * Nodemailer and ImapFlow throw raw errors with inconsistent messages.
     * Classify them into actionable strings the API can return to the client.
     *
     * Note: Error message matching is string-based and fragile by nature.
     * These patterns cover the most common cases but are [Inference] based
     * on known library behavior — not guaranteed to cover every server.
     */
    private static classifyImapError(err: unknown): string {
        if (!(err instanceof Error)) return "Unknown IMAP error";

        const msg = err.message.toLowerCase();

        if (
            msg.includes("authentication") ||
            msg.includes("invalid credentials") ||
            msg.includes("login failed")
        ) {
            return "IMAP authentication failed — check email and app password";
        }
        if (msg.includes("econnrefused")) {
            return `IMAP connection refused — check host and port`;
        }
        if (msg.includes("enotfound") || msg.includes("getaddrinfo")) {
            return `IMAP host not found — check the hostname`;
        }
        if (msg.includes("timeout") || msg.includes("etimedout")) {
            return `IMAP connection timed out — server may be unreachable or port may be wrong`;
        }
        if (msg.includes("self signed") || msg.includes("certificate")) {
            return `IMAP TLS certificate error — check whether secure should be true or false`;
        }

        return `IMAP error: ${err.message}`;
    }

    private static classifySmtpError(err: unknown): string {
        if (!(err instanceof Error)) return "Unknown SMTP error";

        const msg = err.message.toLowerCase();

        if (
            msg.includes("invalid login") ||
            msg.includes("authentication") ||
            msg.includes("535")
        ) {
            return "SMTP authentication failed — check email and app password";
        }
        if (msg.includes("econnrefused")) {
            return `SMTP connection refused — check host and port`;
        }
        if (msg.includes("enotfound") || msg.includes("getaddrinfo")) {
            return `SMTP host not found — check the hostname`;
        }
        if (msg.includes("timeout") || msg.includes("etimedout")) {
            return `SMTP connection timed out — server may be unreachable or port may be wrong`;
        }
        if (msg.includes("self signed") || msg.includes("certificate")) {
            return `SMTP TLS certificate error — check whether secure should be true or false`;
        }
        if (msg.includes("534") || msg.includes("less secure")) {
            return `SMTP rejected — Gmail requires an App Password, not your account password`;
        }

        return `SMTP error: ${err.message}`;
    }
}
