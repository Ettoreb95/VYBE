import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL;

export const searchUsers = createAsyncThunk('search/users', async (query, { rejectWithValue }) => {
  try {
    const { data } = await axios.get(`${API}/api/users/search?q=${query}`, { withCredentials: true });
    return { type: 'users', results: data };
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Errore');
  }
});

export const searchPosts = createAsyncThunk('search/posts', async (query, { rejectWithValue }) => {
  try {
    const { data } = await axios.get(`${API}/api/posts/search?q=${query}`, { withCredentials: true });
    return { type: 'posts', results: data };
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Errore');
  }
});

export const searchAll = createAsyncThunk('search/all', async (query, { rejectWithValue }) => {
  try {
    const [usersRes, postsRes] = await Promise.all([
      axios.get(`${API}/api/users/search?q=${query}`, { withCredentials: true }),
      axios.get(`${API}/api/posts/search?q=${query}`, { withCredentials: true }),
    ]);
    return { users: usersRes.data, posts: postsRes.data };
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Errore');
  }
});

const searchSlice = createSlice({
  name: 'search',
  initialState: {
    query: '',
    users: [],
    posts: [],
    loading: false,
    error: null,
  },
  reducers: {
    setQuery: (state, action) => {
      state.query = action.payload;
    },
    clearSearch: (state) => {
      state.query = '';
      state.users = [];
      state.posts = [];
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(searchAll.pending, (state) => { state.loading = true; state.error = null; })
      .addCase(searchAll.fulfilled, (state, action) => {
        state.loading = false;
        state.users = action.payload.users ?? [];
        state.posts = action.payload.posts ?? [];
      })
      .addCase(searchAll.rejected, (state, action) => { state.loading = false; state.error = action.payload; })
      .addCase(searchUsers.fulfilled, (state, action) => {
        state.users = action.payload.results ?? [];
      })
      .addCase(searchPosts.fulfilled, (state, action) => {
        state.posts = action.payload.results ?? [];
      });
  },
});

export const { setQuery, clearSearch } = searchSlice.actions;
export const selectSearchUsers = (state) => state.search.users;
export const selectSearchPosts = (state) => state.search.posts;
export const selectSearchQuery = (state) => state.search.query;
export const selectSearchLoading = (state) => state.search.loading;
export default searchSlice.reducer;
