import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { sendApi, SendMailPayload } from '../api/send.api';

export const sendEmail = createAsyncThunk(
  'compose/send',
  async (payload: SendMailPayload, { rejectWithValue }) => {
    try {
      return await sendApi.send(payload);
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message ?? err.message ?? 'Failed to queue email');
    }
  }
);

// Reply context — populated when user clicks Reply on a message
export interface ReplyContext {
  inReplyTo: string;        // Message-ID of the message being replied to
  references: string[];     // Full references chain
  to: string;               // Pre-filled recipient (original sender)
  subject: string;          // Pre-filled subject with Re: prefix
  profileId: string;        // Must reply from same profile that received it
  gmailThreadId?: string;   // Gmail-specific thread ID for threading in Gmail
}

interface ComposeState {
  isOpen: boolean;
  sending: boolean;
  error: string | null;
  success: boolean;         // From current code: binary success state indicator
  queuedJobId: string | null; // From new code: stores the back-end execution task id
  replyContext: ReplyContext | null;
  idempotencyKey: string | null;
}

const initialState: ComposeState = {
  isOpen: false,
  sending: false,
  error: null,
  success: false,
  queuedJobId: null,
  replyContext: null,
  idempotencyKey: null,
};

const composeSlice = createSlice({
  name: 'compose',
  initialState,
  reducers: {
    openCompose: (s) => {
      s.isOpen = true;
      s.error = null;
      s.success = false;
      s.queuedJobId = null;
      s.replyContext = null;
      s.idempotencyKey = crypto.randomUUID();
    },
    openReply: (s, action: PayloadAction<ReplyContext>) => {
      s.isOpen = true;
      s.error = null;
      s.success = false;
      s.queuedJobId = null;
      s.replyContext = action.payload;
      s.idempotencyKey = crypto.randomUUID();
    },
    closeCompose: (s) => {
      s.isOpen = false;
      s.error = null;
      s.success = false;
      s.queuedJobId = null;
      s.replyContext = null;
      s.idempotencyKey = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendEmail.pending, (s) => {
        s.sending = true;
        s.error = null;
      })
      .addCase(sendEmail.fulfilled, (s, action) => {
        s.sending = false;
        s.success = true; // Retained from current code
        s.queuedJobId = action.payload?.jobId ?? null; // Added from new code payload extraction
        s.isOpen = false;
        s.replyContext = null;
        s.idempotencyKey = null;
      })
      .addCase(sendEmail.rejected, (s, action) => {
        s.sending = false;
        s.error = (action.payload as string) ?? 'Failed to queue email';
      });
  },
});

export const { openCompose, openReply, closeCompose } = composeSlice.actions;
export default composeSlice.reducer;