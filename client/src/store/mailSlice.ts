import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { api as apiClient } from "api";

export interface Address {
  name?: string;
  address: string;
}

export interface Message {
  _id: string;
  messageId: string;
  inReplyTo?: string;
  references?: string[];
  threadKey: string;
  subject?: string;
  from: Address;
  to: Address[];
  cc?: Address[];
  bcc?: Address[];
  bodyText?: string;
  bodyHtml?: string;
  receivedAt: string;
  tags: string[];
}

interface MailState {
  messages: Message[];
  selectedThreadKey: string | null;
  loading: boolean;
  error: string | null;
}

const initialState: MailState = {
  messages: [],
  selectedThreadKey: null,
  loading: false,
  error: null,
};

export const fetchMessages = createAsyncThunk("mail/fetchMessages", async (profileId: string, { rejectWithValue }) => {
  try {
    const res = await apiClient.get(`/sync/${profileId}/messages`);
    return res.data.messages as Message[];
  } catch (err: any) {
    return rejectWithValue(err.response?.data?.message ?? "Failed to fetch messages");
  }
});

const mailSlice = createSlice({
  name: "mail",
  initialState,
  reducers: {
    selectThread: (state, action) => {
      state.selectedThreadKey = action.payload;
    },
    clearMessages: (state) => {
      state.messages = [];
      state.selectedThreadKey = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMessages.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        state.loading = false;
        state.messages = action.payload;
      })
      .addCase(fetchMessages.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { selectThread, clearMessages } = mailSlice.actions;
export default mailSlice.reducer;
