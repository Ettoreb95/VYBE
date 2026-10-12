import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as favoritesApi from '../api/favoritesApi';

// ── Thunks ──────────────────────────────────────────────────────────────────
export const fetchBookmarks = createAsyncThunk(
  'bookmarks/fetchBookmarks',
  async (_, { rejectWithValue }) => {
    try {
      const data = await favoritesApi.getFavorites();
      return Array.isArray(data) ? data : [];
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Errore');
    }
  },
);

export const toggleBookmark = createAsyncThunk(
  'bookmarks/toggleBookmark',
  async (postId, { getState, rejectWithValue }) => {
    try {
      const { bookmarks } = getState();
      const isBookmarked = bookmarks.bookmarkedIds.includes(postId);
      if (isBookmarked) {
        await favoritesApi.removeFavorite(postId);
        return { postId, added: false };
      } else {
        await favoritesApi.addFavorite(postId);
        return { postId, added: true };
      }
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Errore');
    }
  },
);

// ── Slice ───────────────────────────────────────────────────────────────────
const bookmarksSlice = createSlice({
  name: 'bookmarks',
  initialState: {
    items: [],
    bookmarkedIds: [],
    loading: false,
    error: null,
  },
  reducers: {
    addBookmarkOptimistic: (state, action) => {
      const postId = action.payload;
      if (!state.bookmarkedIds.includes(postId)) {
        state.bookmarkedIds.push(postId);
        state.items.push({ _id: postId, post: { _id: postId } });
      }
    },
    removeBookmarkOptimistic: (state, action) => {
      const postId = action.payload;
      if (state.bookmarkedIds.includes(postId)) {
        state.bookmarkedIds = state.bookmarkedIds.filter((id) => id !== postId);
        state.items = state.items.filter((p) => (p.post?._id || p._id) !== postId);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchBookmarks
      .addCase(fetchBookmarks.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchBookmarks.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        state.bookmarkedIds = action.payload.map((p) => p.post?._id || p._id);
      })
      .addCase(fetchBookmarks.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // toggleBookmark
      .addCase(toggleBookmark.fulfilled, (state, action) => {
        const { postId, added } = action.payload;
        if (added) {
          if (!state.bookmarkedIds.includes(postId)) {
            state.bookmarkedIds.push(postId);
          }
        } else {
          state.bookmarkedIds = state.bookmarkedIds.filter((id) => id !== postId);
          state.items = state.items.filter((p) => (p.post?._id || p._id) !== postId);
        }
      })
      .addCase(toggleBookmark.rejected, (state, action) => {
        state.error = action.payload;
      });
  },
});

export default bookmarksSlice.reducer;

export const { addBookmarkOptimistic, removeBookmarkOptimistic } = bookmarksSlice.actions;

// ── Selectors ────────────────────────────────────────────────────────────────
export const selectBookmarks = (state) => state.bookmarks.items;
export const selectBookmarkedIds = (state) => state.bookmarks.bookmarkedIds;
export const selectBookmarksLoading = (state) => state.bookmarks.loading;
export const selectIsBookmarked = (postId) => (state) =>
  state.bookmarks.bookmarkedIds.includes(postId);
