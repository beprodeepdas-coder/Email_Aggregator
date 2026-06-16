// src/store/attachmentSlice.ts

import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api as apiClient } from 'api';

export interface AttachmentMeta {
  _id: string;
  messageId: string;
  profileId: string;
  filename: string;
  mimeType: string;
  size: number;
  disposition: 'attachment' | 'inline';
  contentId?: string;
  status: 'stored_inline' | 'pending_fetch' | 'fetching' | 'available' | 'failed';
  storagePath?: string;
  error?: string;
}

interface AttachmentState {
  // keyed by messageId so we don't re-fetch on every expand
  byMessageId: Record<string, AttachmentMeta[]>;
  loadingMessageIds: string[];
  errorByMessageId: Record<string, string>;
}

const initialState: AttachmentState = {
  byMessageId:      {},
  loadingMessageIds: [],
  errorByMessageId:  {},
};

export const fetchAttachments = createAsyncThunk(
  'attachments/fetchByMessage',
  async (messageId: string, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`/attachments/message/${messageId}`);
      return { messageId, attachments: res.data.attachments as AttachmentMeta[] };
    } catch (err: any) {
      return rejectWithValue({
        messageId,
        error: err.response?.data?.message ?? 'Failed to fetch attachments',
      });
    }
  }
);

const attachmentSlice = createSlice({
  name: 'attachments',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAttachments.pending, (state, action) => {
        const messageId = action.meta.arg;
        if (!state.loadingMessageIds.includes(messageId)) {
          state.loadingMessageIds.push(messageId);
        }
        delete state.errorByMessageId[messageId];
      })
      .addCase(fetchAttachments.fulfilled, (state, action) => {
        const { messageId, attachments } = action.payload;
        state.byMessageId[messageId] = attachments;
        state.loadingMessageIds = state.loadingMessageIds.filter((id) => id !== messageId);
      })
      .addCase(fetchAttachments.rejected, (state, action) => {
        const { messageId, error } = action.payload as { messageId: string; error: string };
        state.loadingMessageIds = state.loadingMessageIds.filter((id) => id !== messageId);
        state.errorByMessageId[messageId] = error;
      });
  },
});

export default attachmentSlice.reducer;