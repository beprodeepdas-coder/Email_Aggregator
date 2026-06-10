import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { mailApi } from 'api/mail.api';

export const fetchMessages = createAsyncThunk(
  'mail/fetchMessages',
  async (profileId: string) => {
    const data = await mailApi.getMessages(profileId);
    return data.messages;
  }
);

export const fetchMessageById = createAsyncThunk(
  'mail/fetchById',
  async (messageId: string) => {
    return await mailApi.getMessageById(messageId);
  }
);

interface MailState {
  messages: any[];
  selectedMessage: any | null;
  loading: boolean;
  error: string | null;
}

const initialState: MailState = {
  messages: [],
  selectedMessage: null,
  loading: false,
  error: null,
};

const mailSlice = createSlice({
  name: 'mail',
  initialState,
  reducers: {
    clearSelectedMessage: (s) => { s.selectedMessage = null; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMessages.pending,      (s) => { s.loading = true; })
      .addCase(fetchMessages.fulfilled,    (s, a) => { s.loading = false; s.messages = a.payload; })
      .addCase(fetchMessages.rejected,     (s, a) => { s.loading = false; s.error = a.error.message ?? null; })
      .addCase(fetchMessageById.pending,   (s) => { s.loading = true; })
      .addCase(fetchMessageById.fulfilled, (s, a) => { s.loading = false; s.selectedMessage = a.payload; })
      .addCase(fetchMessageById.rejected,  (s, a) => { s.loading = false; s.error = a.error.message ?? null; });
  },
});

export const { clearSelectedMessage } = mailSlice.actions;
export default mailSlice.reducer;