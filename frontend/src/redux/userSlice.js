import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as userApi from '../api/userApi';
import * as authApi from '../api/authApi';
import * as favoritesApi from '../api/favoritesApi';
import { config } from '../config';

const withUiPrefsDefaults = (user) => {
  if (!user || typeof user !== 'object') return user;
  const uiPrefs =
    user.uiPrefs && typeof user.uiPrefs === 'object' && !Array.isArray(user.uiPrefs)
      ? user.uiPrefs
      : {};
  const density = uiPrefs.density || 'comfortable';
  const feedLayout = uiPrefs.feedLayout || 'card';
  const language = uiPrefs.language || 'it';
  return { ...user, uiPrefs: { ...uiPrefs, density, feedLayout, language } };
};

export const loginUser = createAsyncThunk(
  'user/loginUser',
  async (credentials, { rejectWithValue }) => {
    try {
      const data = await authApi.login(credentials);
      return data.user;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const logoutUser = createAsyncThunk('user/logoutUser', async () => {
  try {
    window.dispatchEvent(new CustomEvent('auth:logout-intent'));
  } catch (_err) {
    void _err;
  }
  try {
    await authApi.logout();
  } catch (_error) {
    void _error;
  }
  try {
    localStorage.removeItem('isDemo');
  } catch (_err) {
    void _err;
  }
  return null;
});

export const fetchCurrentUser = createAsyncThunk(
  'user/fetchCurrentUser',
  async (_, { rejectWithValue }) => {
    if (!config.authEnabled) {
      return null;
    }
    try {
      const data = await authApi.getCurrentUser();
      return data.user;
    } catch (error) {
      const status = error?.response?.status;
      if (!status || status === 401 || status === 403) {
        return null;
      }
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const updateUserProfile = createAsyncThunk(
  'user/updateProfile',
  async (profileData, { rejectWithValue }) => {
    try {
      const data = await userApi.updateProfile(profileData);
      return data.user;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const updateProfileImage = createAsyncThunk(
  'user/updateProfileImage',
  async (formData, { rejectWithValue }) => {
    try {
      const data = await userApi.uploadProfileImage(formData);
      return data.profileImage;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const updateUserSettings = createAsyncThunk(
  'user/updateSettings',
  async (settingsData, { rejectWithValue }) => {
    try {
      const data = await userApi.updateSettings(settingsData);
      return data.settings;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const changePassword = createAsyncThunk(
  'user/changePassword',
  async (passwordData, { rejectWithValue }) => {
    try {
      const data = await userApi.changePassword(passwordData);
      return data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const deleteAccount = createAsyncThunk(
  'user/deleteAccount',
  async (_, { rejectWithValue }) => {
    try {
      await userApi.deleteAccount();
      return null;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const logoutAllDevices = createAsyncThunk(
  'user/logoutAllDevices',
  async (_, { rejectWithValue }) => {
    try {
      const data = await authApi.logoutAllDevices();
      return data;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const addPostToFavorites = createAsyncThunk(
  'user/addFavorite',
  async (postId, { rejectWithValue }) => {
    try {
      await favoritesApi.addFavorite(postId);
      return postId;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const removePostFromFavorites = createAsyncThunk(
  'user/removeFavorite',
  async (postId, { rejectWithValue }) => {
    try {
      await favoritesApi.removeFavorite(postId);
      return postId;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

const userSlice = createSlice({
  name: 'user',
  initialState: {
    currentUser: null,
    onlineUsers: [], // List of online users
    notificationCount: 0, // Centralized notification count
    loading: false,
    error: null,
    isInitialized: false, // Tracks if initial user check is complete
    updateStatus: 'idle', // idle, loading, succeeded, failed
    updateError: null,
    settingsUpdateStatus: 'idle',
    settingsUpdateError: null,
    authStatus: 'idle', // idle, loading, succeeded, failed
    authError: null,
  },
  reducers: {
    setCurrentUser: (state, action) => {
      state.currentUser = withUiPrefsDefaults(action.payload);
      state.isInitialized = true;
    },
    setNotificationCount: (state, action) => {
      state.notificationCount = action.payload;
    },
    incrementNotificationCount: (state) => {
      state.notificationCount = state.notificationCount < 15 ? state.notificationCount + 1 : 0;
    },
    resetUpdateStatus: (state) => {
      state.updateStatus = 'idle';
      state.updateError = null;
    },
    resetSettingsUpdateStatus: (state) => {
      state.settingsUpdateStatus = 'idle';
      state.settingsUpdateError = null;
    },
    resetAuthStatus: (state) => {
      state.authStatus = 'idle';
      state.authError = null;
    },
    updateFollowing: (state, action) => {
      if (state.currentUser) {
        state.currentUser.following = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.authStatus = 'loading';
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.currentUser = withUiPrefsDefaults(action.payload);
        state.isInitialized = true;
        state.authStatus = 'succeeded';
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.authStatus = 'failed';
        state.authError = action.payload;
      })
      // Logout
      .addCase(logoutUser.pending, (state) => {
        state.currentUser = null;
        state.isInitialized = true;
        state.authStatus = 'idle';
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.currentUser = null;
        state.isInitialized = true;
        state.authStatus = 'idle';
      })
      // Fetch Current User
      .addCase(fetchCurrentUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.loading = false;
        state.isInitialized = true;
        state.currentUser = withUiPrefsDefaults(action.payload);
      })
      .addCase(fetchCurrentUser.rejected, (state, action) => {
        state.loading = false;
        state.isInitialized = true;
        state.error = action.payload;
      })
      // Update Profile
      .addCase(updateUserProfile.pending, (state) => {
        state.updateStatus = 'loading';
        state.updateError = null;
      })
      .addCase(updateUserProfile.fulfilled, (state, action) => {
        state.updateStatus = 'succeeded';
        state.currentUser = withUiPrefsDefaults({ ...state.currentUser, ...action.payload });
      })
      .addCase(updateUserProfile.rejected, (state, action) => {
        state.updateStatus = 'failed';
        state.updateError = action.payload;
      })
      // Update Profile Image
      .addCase(updateProfileImage.pending, (state) => {
        state.updateStatus = 'loading';
        state.updateError = null;
      })
      .addCase(updateProfileImage.fulfilled, (state, action) => {
        state.updateStatus = 'succeeded';
        if (state.currentUser) {
          state.currentUser.profileImage = action.payload;
        }
      })
      .addCase(updateProfileImage.rejected, (state, action) => {
        state.updateStatus = 'failed';
        state.updateError = action.payload;
      })
      // Update Settings
      .addCase(updateUserSettings.pending, (state, action) => {
        state.settingsUpdateStatus = 'loading';
        state.settingsUpdateError = null;
        const incoming = action?.meta?.arg;
        if (!state.currentUser || !incoming || typeof incoming !== 'object') return;
        state.currentUser = {
          ...state.currentUser,
          privacySettings: incoming.privacySettings
            ? { ...(state.currentUser.privacySettings || {}), ...incoming.privacySettings }
            : state.currentUser.privacySettings,
          notificationSettings: incoming.notificationSettings
            ? {
                ...(state.currentUser.notificationSettings || {}),
                ...incoming.notificationSettings,
              }
            : state.currentUser.notificationSettings,
          uiPrefs: incoming.uiPrefs
            ? { ...(state.currentUser.uiPrefs || {}), ...incoming.uiPrefs }
            : state.currentUser.uiPrefs,
        };
        state.currentUser = withUiPrefsDefaults(state.currentUser);
      })
      .addCase(updateUserSettings.fulfilled, (state, action) => {
        state.settingsUpdateStatus = 'succeeded';
        // Merge settings into currentUser
        state.currentUser = {
          ...state.currentUser,
          privacySettings: action.payload.privacySettings || state.currentUser.privacySettings,
          notificationSettings:
            action.payload.notificationSettings || state.currentUser.notificationSettings,
          uiPrefs: action.payload.uiPrefs || state.currentUser.uiPrefs,
        };
        state.currentUser = withUiPrefsDefaults(state.currentUser);
      })
      .addCase(updateUserSettings.rejected, (state, action) => {
        state.settingsUpdateStatus = 'failed';
        state.settingsUpdateError = action.payload;
      })
      // Change Password
      .addCase(changePassword.pending, (state) => {
        state.updateStatus = 'loading';
        state.updateError = null;
      })
      .addCase(changePassword.fulfilled, (state) => {
        state.updateStatus = 'succeeded';
      })
      .addCase(changePassword.rejected, (state, action) => {
        state.updateStatus = 'failed';
        state.updateError = action.payload;
      })
      // Delete Account
      .addCase(deleteAccount.fulfilled, (state) => {
        state.currentUser = null;
        state.authStatus = 'idle';
      })
      // Logout All Devices
      .addCase(logoutAllDevices.fulfilled, (state) => {
        state.currentUser = null;
        state.authStatus = 'idle';
      })
      // Favorites
      .addCase(addPostToFavorites.fulfilled, (state, action) => {
        if (state.currentUser) {
          if (!state.currentUser.favorites) {
            state.currentUser.favorites = [];
          }
          const exists = state.currentUser.favorites.some(
            (fav) => fav.post?._id === action.payload || fav.post === action.payload,
          );
          if (!exists) {
            state.currentUser.favorites.push({
              post: action.payload,
              savedAt: new Date().toISOString(),
            });
          }
        }
      })
      .addCase(removePostFromFavorites.fulfilled, (state, action) => {
        if (state.currentUser && state.currentUser.favorites) {
          state.currentUser.favorites = state.currentUser.favorites.filter(
            (fav) => fav.post?._id !== action.payload && fav.post !== action.payload,
          );
        }
      });
  },
});

export const {
  setCurrentUser,
  setNotificationCount,
  incrementNotificationCount,
  resetUpdateStatus,
  resetSettingsUpdateStatus,
  resetAuthStatus,
  updateFollowing,
} = userSlice.actions;
export default userSlice.reducer;
