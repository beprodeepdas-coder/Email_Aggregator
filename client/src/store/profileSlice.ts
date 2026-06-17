// src/store/profileSlice.ts

import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api as apiClient } from 'api';

export interface Profile {
  id:               string;
  provider:         'gmail' | 'imap';
  email:            string;
  displayName?:     string;
  status:           'active' | 'inactive' | 'unverified';
  lastSyncAt?:      string;
  fallbackProfiles: string[]; // ordered list of profile IDs
}

interface ProfileState {
  profiles:          Profile[];
  selectedProfileId: string | null;
  loading:           boolean;
  error:             string | null;
  syncingId:         string | null;
  updatingFallbackId: string | null;
}

const initialState: ProfileState = {
  profiles:           [],
  selectedProfileId:  null,
  loading:            false,
  error:              null,
  syncingId:          null,
  updatingFallbackId: null,
};

export const fetchProfiles = createAsyncThunk(
  'profiles/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiClient.get('/profiles');
      return res.data.profiles;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message ?? 'Failed to fetch profiles');
    }
  }
);

export const addImapProfile = createAsyncThunk(
  'profiles/addImap',
  async (data: {
    email:       string;
    displayName?: string;
    appPassword: string;
    imapHost:    string;
    imapPort:    number;
    imapSecure:  boolean;
    smtpHost:    string;
    smtpPort:    number;
    smtpSecure:  boolean;
  }, { rejectWithValue }) => {
    try {
      const res = await apiClient.post('/profiles/imap', data);
      return res.data.profile;
    } catch (err: any) {
      const data = err.response?.data;
      return rejectWithValue(
        data?.imap?.error ?? data?.smtp?.error ?? data?.message ?? 'Failed to add profile'
      );
    }
  }
);

export const deleteProfile = createAsyncThunk(
  'profiles/delete',
  async (profileId: string, { rejectWithValue }) => {
    try {
      await apiClient.delete(`/profiles/${profileId}`);
      return profileId;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message ?? 'Failed to delete profile');
    }
  }
);

export const syncProfile = createAsyncThunk(
  'profiles/sync',
  async (arg: { profileId: string; fromDate?: string; toDate?: string }, { rejectWithValue }) => {
    try {
      const { profileId, fromDate, toDate } = arg;
      const res = await apiClient.post(`/sync/${profileId}`, { fromDate, toDate });
      return { profileId, result: res.data };
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message ?? 'Sync failed');
    }
  }
);

export const connectGmail = createAsyncThunk(
  'profiles/connectGmail',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiClient.get('/auth/gmail');
      return res.data.url as string;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message ?? 'Failed to initiate Gmail OAuth');
    }
  }
);

export const updateFallbacks = createAsyncThunk(
  'profiles/updateFallbacks',
  async (
    { profileId, fallbackProfileIds }: { profileId: string; fallbackProfileIds: string[] },
    { rejectWithValue }
  ) => {
    try {
      await apiClient.patch(`/profiles/${profileId}/fallbacks`, { fallbackProfileIds });
      return { profileId, fallbackProfileIds };
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message ?? 'Failed to update fallbacks');
    }
  }
);

const profileSlice = createSlice({
  name: 'profiles',
  initialState,
  reducers: {
    selectProfile: (state, action) => {
      state.selectedProfileId = action.payload;
    },
    clearProfileError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // fetch
      .addCase(fetchProfiles.pending,   (state) => { state.loading = true; })
      .addCase(fetchProfiles.fulfilled, (state, action) => {
        state.loading  = false;
        state.profiles = action.payload;
        if (!state.selectedProfileId && action.payload.length > 0) {
          const first = action.payload.find((p: Profile) => p.status === 'active');
          if (first) state.selectedProfileId = first.id;
        }
      })
      .addCase(fetchProfiles.rejected, (state, action) => {
        state.loading = false;
        state.error   = action.payload as string;
      })
      // add imap
      .addCase(addImapProfile.fulfilled, (state, action) => {
        state.profiles.push(action.payload);
      })
      .addCase(addImapProfile.rejected, (state, action) => {
        state.error = action.payload as string;
      })
      // delete
      .addCase(deleteProfile.fulfilled, (state, action) => {
        const deleted = state.profiles.find((p) => p.id === action.payload);
        if (deleted) deleted.status = 'inactive';
        if (state.selectedProfileId === action.payload) {
          const next = state.profiles.find(
            (p) => p.id !== action.payload && p.status === 'active'
          );
          state.selectedProfileId = next?.id ?? null;
        }
      })
      // sync
      .addCase(syncProfile.pending,    (state, action) => { state.syncingId = action.meta.arg.profileId; })
      .addCase(syncProfile.fulfilled,  (state, action) => {
        state.syncingId = null;
        const profile = state.profiles.find((p) => p.id === action.payload.profileId);
        if (profile) profile.lastSyncAt = new Date().toISOString();
      })
      .addCase(syncProfile.rejected,   (state) => { state.syncingId = null; })
      // updateFallbacks
      .addCase(updateFallbacks.pending, (state, action) => {
        state.updatingFallbackId = action.meta.arg.profileId;
        state.error = null;
      })
      .addCase(updateFallbacks.fulfilled, (state, action) => {
        state.updatingFallbackId = null;
        const profile = state.profiles.find((p) => p.id === action.payload.profileId);
        if (profile) profile.fallbackProfiles = action.payload.fallbackProfileIds;
      })
      .addCase(updateFallbacks.rejected, (state, action) => {
        state.updatingFallbackId = null;
        state.error = action.payload as string;
      });
  },
});

export const { selectProfile, clearProfileError } = profileSlice.actions;
export default profileSlice.reducer;