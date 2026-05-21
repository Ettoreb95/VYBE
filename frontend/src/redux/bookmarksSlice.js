import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL;

export const fetchBookmarks = createAsyncThunk('bookmarks/fetch', async (_, { rejectWithValue }) => {
  try {
    const { data } = await axios.get(`${API}/api/bookmarks`, { withCredentials: true });
    return data.data;
  } catch (err) { return rejectWithValue(err.response?.data?.message || 'Errore'); }
});

export const toggleBookmark = createAsyncThunk('bookmarks/toggle', async (postId, { rejectWithValue }) => {
  try {
    const { data } = await axios.post(`${API}/api/bookmarks/${postId}`, {}, { withCredentials: true });
    return { postId, added: data.added };
  } catch (err) { return rejectWithValue(err.response?.data?.message || 'Errore'); }
});

const bookmarksSlice = createSlice({
  name: 'bookmarks',
  initialState: { items: [], bookmarkedIds: [], loading: false, error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBookmarks.pending, (state) => { state.loading = true; state.error = null; })
      .addCase(fetchBookmarks.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload ?? [];
        state.bookmarkedIds = state.items.map((p) => p._id);
      })
      .addCase(fetchBookmarks.rejected, (state, action) => { state.loading = false; state.error = action.payload; })
      .addCase(toggleBookmark.fulfilled, (state, action) => {
        const { postId, added } = action.payload;
        if (added) { state.bookmarkedIds.push(postId); }
        else {
          state.bookmarkedIds = state.bookmarkedIds.filter((id) => id !== postId);
          state.items = state.items.filter((p) => p._id !== postId);
        }
      });
  },
});

export const selectBookmarks = (state) => state.bookmarks.items;
export const selectIsBookmarked = (postId) => (state) => state.bookmarks.bookmarkedIds.includes(postId);
export const selectBookmarksLoading = (state) => state.bookmarks.loading;

export default bookmarksSlice.reducer;
