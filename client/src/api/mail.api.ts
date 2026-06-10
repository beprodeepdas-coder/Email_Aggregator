import { api } from "api";


export const mailApi = {
  getProfiles: () =>
    api.get('/profiles').then(r => r.data),

  triggerSync: (profileId: string) =>
    api.post(`/mail/sync/${profileId}`).then(r => r.data),

  getMessages: (profileId: string, params?: {
    tag?: string; q?: string; limit?: number; skip?: number;
  }) => api.get(`/mail/messages/${profileId}`, { params }).then(r => r.data),

  getMessageById: (messageId: string) =>
    api.get(`/mail/message/${messageId}`).then(r => r.data),
};