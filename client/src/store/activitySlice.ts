// src/store/activitySlice.ts

import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api as apiClient } from 'api';

export interface ActivityEvent {
  ts:         string;
  state:      string;
  profileId?: string;
  messageId?: string;
  error?:     string;
}

export interface ActivitySummary {
  total:     number;
  succeeded: number;
  failed:    number;
}

export interface Activity {
  _id:       string;
  userId:    string;
  profileId: string;
  type:      'sync' | 'send';
  status:    'queued' | 'in_progress' | 'completed' | 'failed';
  startedAt: string;
  endedAt?:  string;
  jobId:     string;
  summary:   ActivitySummary;
  events:    ActivityEvent[];
}

interface ActivityState {
  activities:  Activity[];
  loading:     boolean;
  error:        string | null;
  lastFetched:  string | null;
}

const initialState: ActivityState = {
  activities:  [],
  loading:     false,
  error:       null,
  lastFetched: null,
};

export const fetchActivities = createAsyncThunk(
  'activities/fetch',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiClient.get('/activities');
      return res.data.activities as Activity[];
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message ?? 'Failed to fetch activities');
    }
  }
);

const activitySlice = createSlice({
  name: 'activities',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchActivities.pending, (state) => {
        state.loading = true;
        state.error   = null;
      })
      .addCase(fetchActivities.fulfilled, (state, action) => {
        state.loading     = false;
        state.activities  = action.payload;
        state.lastFetched = new Date().toISOString();
      })
      .addCase(fetchActivities.rejected, (state, action) => {
        state.loading = false;
        state.error   = action.payload as string;
      });
  },
});

export default activitySlice.reducer;