import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL;

// ── Thunks ──────────────────────────────────────────────────────────────────
export const fetchAdminUsers = createAsyncThunk('admin/fetchUsers', async (_, { rejectWithValue }) => {
  try {
    const { data } = await axios.get(`${API}/api/admin/users`, { withCredentials: true });
    return data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Errore');
  }
});

export const fetchAdminReports = createAsyncThunk('admin/fetchReports', async (_, { rejectWithValue }) => {
  try {
    const { data } = await axios.get(`${API}/api/admin/reports`, { withCredentials: true });
    return data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Errore');
  }
});

export const banUser = createAsyncThunk('admin/banUser', async (userId, { rejectWithValue }) => {
  try {
    const { data } = await axios.patch(`${API}/api/admin/users/${userId}/ban`, {}, { withCredentials: true });
    return { userId, ...data };
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Errore');
  }
});

export const deleteAdminPost = createAsyncThunk('admin/deletePost', async (postId, { rejectWithValue }) => {
  try {
    await axios.delete(`${API}/api/admin/posts/${postId}`, { withCredentials: true });
    return postId;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Errore');
  }
});

export const resolveReport = createAsyncThunk('admin/resolveReport', async (reportId, { rejectWithValue }) => {
  try {
    const { data } = await axios.patch(`${API}/api/admin/reports/${reportId}/resolve`, {}, { withCredentials: true });
    return { reportId, ...data };
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Errore');
  }
});

// ── Slice ───────────────────────────────────────────────────────────────────
const adminSlice = createSlice({
  name: 'admin',
  initialState: {
    users: [],
    reports: [],
    loading: false,
    error: null,
    stats: null,
  },
  reducers: {
    clearAdminError: (state) => { state.error = null; },
  },
  extraReducers: (builder) => {
    builder
      // fetchAdminUsers
      .addCase(fetchAdminUsers.pending, (state) => { state.loading = true; state.error = null; })
      .addCase(fetchAdminUsers.fulfilled, (state, action) => {
        state.loading = false;
        state.users = action.payload ?? [];
      })
      .addCase(fetchAdminUsers.rejected, (state, action) => { state.loading = false; state.error = action.payload; })
      // fetchAdminReports
      .addCase(fetchAdminReports.fulfilled, (state, action) => {
        state.reports = action.payload ?? [];
      })
      // banUser
      .addCase(banUser.fulfilled, (state, action) => {
        const idx = state.users.findIndex((u) => u._id === action.payload.userId);
        if (idx !== -1) state.users[idx].banned = true;
      })
      // deleteAdminPost - only affects reports list
      .addCase(deleteAdminPost.fulfilled, (state, action) => {
        state.reports = state.reports.filter((r) => r.postId !== action.payload);
      })
      // resolveReport
      .addCase(resolveReport.fulfilled, (state, action) => {
        const idx = state.reports.findIndex((r) => r._id === action.payload.reportId);
        if (idx !== -1) state.reports[idx].resolved = true;
      });
  },
});

export const { clearAdminError } = adminSlice.actions;
export const selectAdminUsers = (state) => state.admin.users;
export const selectAdminReports = (state) => state.admin.reports;
export const selectAdminLoading = (state) => state.admin.loading;
export default adminSlice.reducer;
