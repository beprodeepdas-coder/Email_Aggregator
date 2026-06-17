import { api } from "api";

export interface SendMailPayload {
  profileId: string;
  to: string;
  subject: string;
  bodyHtml?: string;
  bodyText?: string;
  cc?: string;
  bcc?: string;
  files?: File[];
  // Reply fields
  inReplyTo?: string;
  references?: string[];
  gmailThreadId?: string;
  idempotencyKey?: string;
}

export const sendApi = {
  send: async (payload: SendMailPayload) => {
    const form = new FormData();

    form.append("profileId", payload.profileId);
    form.append("to", payload.to);
    form.append("subject", payload.subject);

    if (payload.bodyHtml) form.append("bodyHtml", payload.bodyHtml);
    if (payload.bodyText) form.append("bodyText", payload.bodyText);
    if (payload.cc) form.append("cc", payload.cc);
    if (payload.bcc) form.append("bcc", payload.bcc);

    // Reply headers
    if (payload.inReplyTo) form.append("inReplyTo", payload.inReplyTo);
    if (payload.gmailThreadId) form.append("gmailThreadId", payload.gmailThreadId);
    if (payload.references) {
      // Send as JSON string — controller will parse it back
      payload.references?.forEach((ref) => form.append("references[]", ref));
    }

    if (payload.files) {
      payload.files.forEach((file) => form.append("attachments", file));
    }

    return api
      .post("/send", form, {
        headers: {
          "Content-Type": "multipart/form-data",
          ...(payload.idempotencyKey && { "X-Idempotency-Key": payload.idempotencyKey }),
        },
      })
      .then((r) => r.data);
  },
};
