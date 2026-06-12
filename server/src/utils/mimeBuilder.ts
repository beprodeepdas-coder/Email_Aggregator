// src/utils/mimeBuilder.ts
// Builds a plain RFC 2822 message string.
// Used by GmailProvider (base64url encoded for API)
// and ImapProvider/Nodemailer doesn't need this — Nodemailer builds MIME internally.

interface MimeOptions {
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  bodyText?: string;
  bodyHtml?: string;
  inReplyTo?: string;
  references?: string[];
}

export const buildRfc2822Message = (opts: MimeOptions): string => {
  const lines: string[] = [];

  lines.push(`From: ${opts.from}`);
  lines.push(`To: ${opts.to.join(', ')}`);

  if (opts.cc && opts.cc.length > 0) {
    lines.push(`Cc: ${opts.cc.join(', ')}`);
  }
  if (opts.bcc && opts.bcc.length > 0) {
    lines.push(`Bcc: ${opts.bcc.join(', ')}`);
  }

  // Encode subject for non-ASCII characters
  lines.push(`Subject: ${encodeSubject(opts.subject)}`);
  lines.push(`MIME-Version: 1.0`);

  if (opts.inReplyTo) {
    lines.push(`In-Reply-To: <${opts.inReplyTo}>`);
  }
  if (opts.references && opts.references.length > 0) {
    lines.push(`References: ${opts.references.map((r) => `<${r}>`).join(' ')}`);
  }

  if (opts.bodyHtml && opts.bodyText) {
    // multipart/alternative — clients pick best format
    const boundary = `boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    lines.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
    lines.push('');
    lines.push(`--${boundary}`);
    lines.push('Content-Type: text/plain; charset=UTF-8');
    lines.push('Content-Transfer-Encoding: quoted-printable');
    lines.push('');
    lines.push(opts.bodyText);
    lines.push(`--${boundary}`);
    lines.push('Content-Type: text/html; charset=UTF-8');
    lines.push('Content-Transfer-Encoding: quoted-printable');
    lines.push('');
    lines.push(opts.bodyHtml);
    lines.push(`--${boundary}--`);
  } else if (opts.bodyHtml) {
    lines.push('Content-Type: text/html; charset=UTF-8');
    lines.push('Content-Transfer-Encoding: quoted-printable');
    lines.push('');
    lines.push(opts.bodyHtml);
  } else {
    lines.push('Content-Type: text/plain; charset=UTF-8');
    lines.push('Content-Transfer-Encoding: quoted-printable');
    lines.push('');
    lines.push(opts.bodyText ?? '');
  }

  return lines.join('\r\n');
};

// RFC 2047 encoded-word for non-ASCII subjects
const encodeSubject = (subject: string): string => {
  if (/^[\x00-\x7F]*$/.test(subject)) return subject; // pure ASCII — no encoding needed
  return `=?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`;
};