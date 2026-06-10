import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { sendApi, SendMailPayload } from '../api/send.api';

export const sendEmail = createAsyncThunk(
  'compose/send',
  async (payload: SendMailPayload) => {
    return await sendApi.send(payload);
  }
);

interface ComposeState {
  isOpen:  boolean;
  sending: boolean;
  error:   string | null;
  success: boolean;
}

const initialState: ComposeState = {
  isOpen:  false,
  sending: false,
  error:   null,
  success: false,
};

const composeSlice = createSlice({
  name: 'compose',
  initialState,
  reducers: {
    openCompose:  (s) => { s.isOpen = true;  s.error = null; s.success = false; },
    closeCompose: (s) => { s.isOpen = false; s.error = null; s.success = false; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendEmail.pending,   (s) => { s.sending = true;  s.error = null; })
      .addCase(sendEmail.fulfilled, (s) => { s.sending = false; s.success = true; s.isOpen = false; })
      .addCase(sendEmail.rejected,  (s, a) => { s.sending = false; s.error = a.error.message ?? 'Send failed'; });
  },
});

export const { openCompose, closeCompose } = composeSlice.actions;
export default composeSlice.reducer;