import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { searchApi } from '../api/search.api';
import { Message } from './mailSlice';

export const searchMessages = createAsyncThunk(
  'search/searchMessages',
  async ({ q, profileId }: { q: string; profileId: string }, { rejectWithValue }) => {
    try {
      return await searchApi.search(q, profileId);
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message ?? 'Search failed');
    }
  }
);

interface SearchState {
  query: string;
  results: Message[];
  loading: boolean;
  error: string | null;
  isActive: boolean;
}

const initialState: SearchState = {
  query: '',
  results: [],
  loading: false,
  error: null,
  isActive: false,
};

const searchSlice = createSlice({
  name: 'search',
  initialState,
  reducers: {
    setQuery: (s, action: PayloadAction<string>) => {
      s.query = action.payload;
      if (!action.payload.trim()) {
        s.isActive = false;
        s.results = [];
        s.error = null;
      }
    },
    clearSearch: (s) => {
      s.query = '';
      s.results = [];
      s.loading = false;
      s.error = null;
      s.isActive = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(searchMessages.pending, (s) => {
        s.loading = true;
        s.error = null;
        s.isActive = true;
      })
      .addCase(searchMessages.fulfilled, (s, action) => {
        s.loading = false;
        s.results = action.payload.messages;
      })
      .addCase(searchMessages.rejected, (s, action) => {
        s.loading = false;
        s.error = action.payload as string;
      });
  },
});

export const { setQuery, clearSearch } = searchSlice.actions;
export default searchSlice.reducer;