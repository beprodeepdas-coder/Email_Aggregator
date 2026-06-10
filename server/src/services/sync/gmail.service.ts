import { google, gmail_v1 } from 'googleapis';
import { oauth2Client } from '../../config/google.config';
import { profileRepo } from '../../repositories/profile.repo';
import { messageRepo } from '../../repositories/message.repo';


const decodeBody = (data?: string | null): string => {
  if (!data) return '';
  return Buffer.from(
    data.replace(/-/g, '+').replace(/_/g, '/'),
    'base64'
  ).toString('utf-8');
};

const getHeader = (headers: gmail_v1.Schema$MessagePartHeader[], name: string): string =>
  headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

export const gmailService = {
  fetchAndStore: async (profileId: string, maxResults = 50) => {
    const profile = await profileRepo.findById(profileId);
    if (!profile) throw new Error('Profile not found');

    oauth2Client.setCredentials({
      access_token:  profile.accessToken ?? undefined,
      refresh_token: profile.refreshToken ?? undefined,
    });

    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

    const listRes = await gmail.users.messages.list({
      userId: 'me',
      maxResults,
    });

    const messageIds = listRes.data.messages || [];
    let saved = 0;

    for (const { id } of messageIds) {
      if (!id) continue;

      const msgRes = await gmail.users.messages.get({
        userId: 'me',
        id,
        format: 'full',
      });

      const msg    = msgRes.data;
      const headers = msg.payload?.headers || [];
      const parts   = msg.payload?.parts   || [];

      let bodyPlain = '';
      let bodyHtml  = '';

      if (msg.payload?.mimeType === 'text/plain') {
        bodyPlain = decodeBody(msg.payload.body?.data);
      } else if (msg.payload?.mimeType === 'text/html') {
        bodyHtml = decodeBody(msg.payload.body?.data);
      } else {
        for (const part of parts) {
          if (part.mimeType === 'text/plain') bodyPlain = decodeBody(part.body?.data);
          if (part.mimeType === 'text/html')  bodyHtml  = decodeBody(part.body?.data);
        }
      }

      const tags = (msg.labelIds || [])
        .filter((l): l is string => typeof l === 'string')
        .map(l => l.toLowerCase());

      await messageRepo.upsert(profileId, id, {
        threadId:  msg.threadId || '',
        subject:   getHeader(headers, 'subject'),
        from:      getHeader(headers, 'from'),
        to:        getHeader(headers, 'to').split(',').map(s => s.trim()),
        date:      new Date(parseInt(msg.internalDate || '0', 10)),
        snippet:   msg.snippet || '',
        bodyPlain,
        bodyHtml,
        tags,
        isRead: !(msg.labelIds || []).includes('UNREAD'),
      });

      saved++;
    }

    return { fetched: messageIds.length, saved };
  },
};