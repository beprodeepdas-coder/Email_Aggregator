import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { mailApi } from 'api/mail.api';

export const fetchProfiles = createAsyncThunk('profiles/fetchAll', async () => {
  return await mailApi.getProfiles();
});

export const syncProfile = createAsyncThunk('profiles/sync', async (profileId: string) => {
  return await mailApi.triggerSync(profileId);
});

interface ProfileState {
  profiles: any[];
  loading: boolean;
  error: string | null;
}

const initialState: ProfileState = { profiles: [], loading: false, error: null };

const profileSlice = createSlice({
  name: 'profiles',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProfiles.pending,   (s) => { s.loading = true; })
      .addCase(fetchProfiles.fulfilled, (s, a) => { s.loading = false; s.profiles = a.payload; })
      .addCase(fetchProfiles.rejected,  (s, a) => { s.loading = false; s.error = a.error.message ?? null; });
  },
});

export default profileSlice.reducer;