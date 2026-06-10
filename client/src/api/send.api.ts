import { api } from 'api';


export interface SendMailPayload {
  profileId: string;
  to:        string;
  subject:   string;
  bodyHtml:  string;
  cc?:       string;
  bcc?:      string;
  files?:    File[];
}

export const sendApi = {
  send: async (payload: SendMailPayload) => {
    const form = new FormData();
    form.append('profileId', payload.profileId);
    form.append('to',        payload.to);
    form.append('subject',   payload.subject);
    form.append('bodyHtml',  payload.bodyHtml);
    if (payload.cc)  form.append('cc',  payload.cc);
    if (payload.bcc) form.append('bcc', payload.bcc);

    if (payload.files) {
      payload.files.forEach(file => form.append('attachments', file));
    }

    return api.post('/send', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data);
  },
};