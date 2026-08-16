import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as adminApi from '../api/adminApi';

// ── Thunks ──────────────────────────────────────────────────────────────────
export const fetchUsers = createAsyncThunk(
  'admin/fetchUsers',
  async ({ q = '', page = 1, limit = 20 } = {}, { rejectWithValue }) => {
    try {
      return await adminApi.getUsers(q, page, limit);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Errore');
    }
  },
);

export const fetchReports = createAsyncThunk(
  'admin/fetchReports',
  async ({ page = 1, limit = 20 } = {}, { rejectWithValue }) => {
    try {
      return await adminApi.getPendingReports(page, limit);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Errore');
    }
  },
);

export const fetchStats = createAsyncThunk('admin/fetchStats', async (_, { rejectWithValue }) => {
  try {
    return await adminApi.getAdminStats();
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || err.message || 'Errore');
  }
});

// auditLogs: riusa i recent reports come proxy di audit trail
export const fetchAuditLogs = createAsyncThunk(
  'admin/fetchAuditLogs',
  async ({ limit = 20 } = {}, { rejectWithValue }) => {
    try {
      return await adminApi.getRecentReports(limit);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Errore');
    }
  },
);

export const banUser = createAsyncThunk('admin/banUser', async (userId, { rejectWithValue }) => {
  try {
    const data = await adminApi.banUser(userId);
    return { userId, ...data };
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || err.message || 'Errore');
  }
});

export const resolveReport = createAsyncThunk(
  'admin/resolveReport',
  async (reportId, { rejectWithValue }) => {
    try {
      const data = await adminApi.resolveReport(reportId);
      return { reportId, ...data };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Errore');
    }
  },
);

// ── Slice ───────────────────────────────────────────────────────────────────
const adminSlice = createSlice({
  name: 'admin',
  initialState: {
    users: [],
    reports: [],
    stats: {},
    auditLogs: [],
    loading: false,
    error: null,
  },
  reducers: {
    clearAdminError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchUsers
      .addCase(fetchUsers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.loading = false;
        state.users = action.payload?.users ?? action.payload ?? [];
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // fetchReports
      .addCase(fetchReports.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchReports.fulfilled, (state, action) => {
        state.loading = false;
        state.reports = action.payload?.reports ?? action.payload ?? [];
      })
      .addCase(fetchReports.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // fetchStats
      .addCase(fetchStats.fulfilled, (state, action) => {
        state.stats = action.payload ?? {};
      })
      // fetchAuditLogs
      .addCase(fetchAuditLogs.fulfilled, (state, action) => {
        state.auditLogs = action.payload?.reports ?? action.payload ?? [];
      })
      // banUser
      .addCase(banUser.fulfilled, (state, action) => {
        const idx = state.users.findIndex((u) => u._id === action.payload.userId);
        if (idx !== -1) state.users[idx].banned = true;
      })
      // resolveReport
      .addCase(resolveReport.fulfilled, (state, action) => {
        const idx = state.reports.findIndex((r) => r._id === action.payload.reportId);
        if (idx !== -1) state.reports[idx].status = 'resolved';
        state.reports = state.reports.filter((r) => r._id !== action.payload.reportId);
      });
  },
});

export const { clearAdminError } = adminSlice.actions;

// ── Selectors ────────────────────────────────────────────────────────────────
export const selectAdminUsers = (state) => state.admin.users;
export const selectAdminReports = (state) => state.admin.reports;
export const selectAdminStats = (state) => state.admin.stats;
export const selectAdminAuditLogs = (state) => state.admin.auditLogs;
export const selectAdminLoading = (state) => state.admin.loading;
export const selectAdminError = (state) => state.admin.error;

export default adminSlice.reducer;
