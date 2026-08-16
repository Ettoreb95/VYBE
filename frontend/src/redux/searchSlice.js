import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { searchAll } from '../api/searchApi';

// ── Thunks ──────────────────────────────────────────────────────────────────
export const fetchSearchResults = createAsyncThunk(
  'search/fetchSearchResults',
  async ({ query, type = 'all', page = 1, limit = 10 }, { rejectWithValue }) => {
    try {
      const data = await searchAll(query, type, page, limit);
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Errore');
    }
  },
);

// ── Slice ───────────────────────────────────────────────────────────────────
const searchSlice = createSlice({
  name: 'search',
  initialState: {
    query: '',
    results: {
      users: [],
      posts: [],
      threads: [],
      topics: [],
    },
    activeFilter: 'all',
    loading: false,
    error: null,
  },
  reducers: {
    setQuery: (state, action) => {
      state.query = action.payload;
    },
    setFilter: (state, action) => {
      state.activeFilter = action.payload;
    },
    clearSearch: (state) => {
      state.query = '';
      state.results = { users: [], posts: [], threads: [], topics: [] };
      state.activeFilter = 'all';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSearchResults.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSearchResults.fulfilled, (state, action) => {
        state.loading = false;
        const data = action.payload;
        state.results = {
          users: data.users ?? [],
          posts: data.posts ?? [],
          threads: data.threads ?? [],
          topics: data.topics ?? [],
        };
      })
      .addCase(fetchSearchResults.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { setQuery, setFilter, clearSearch } = searchSlice.actions;

// ── Selectors ────────────────────────────────────────────────────────────────
export const selectSearchResults = (state) => state.search.results;
export const selectSearchQuery = (state) => state.search.query;
export const selectActiveFilter = (state) => state.search.activeFilter;
export const selectSearchLoading = (state) => state.search.loading;
export const selectSearchError = (state) => state.search.error;

export default searchSlice.reducer;
