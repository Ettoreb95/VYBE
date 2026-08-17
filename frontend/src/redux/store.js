import { configureStore } from '@reduxjs/toolkit';
import {
  persistStore,
  persistReducer,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist';

import userReducer from './userSlice';
import postReducer from './postSlice';
import threadReducer from './threadSlice';
import messagesReducer from './messagesSlice';
import favoritesReducer from './favoritesSlice';
import notificationsReducer from './notificationsSlice';
import bookmarksReducer from './bookmarksSlice';
import searchReducer from './searchSlice';
import adminReducer from './adminSlice';

const createNoopStorage = () => ({
  getItem: async () => null,
  setItem: async (_key, value) => value,
  removeItem: async () => {},
});

const createBrowserStorage = () => ({
  getItem: async (key) => window.localStorage.getItem(key),
  setItem: async (key, value) => {
    window.localStorage.setItem(key, value);
    return value;
  },
  removeItem: async (key) => {
    window.localStorage.removeItem(key);
  },
});

const storage = typeof window !== 'undefined' ? createBrowserStorage() : createNoopStorage();

// Persisti SOLO currentUser e isInitialized — mai token raw
const userPersistConfig = {
  key: 'vybe_user',
  storage,
  whitelist: ['currentUser', 'isInitialized'],
};

const store = configureStore({
  reducer: {
    user: persistReducer(userPersistConfig, userReducer),
    posts: postReducer,
    threads: threadReducer,
    messages: messagesReducer,
    favorites: favoritesReducer,
    notifications: notificationsReducer,
    bookmarks: bookmarksReducer,
    search: searchReducer,
    admin: adminReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

export const persistor = persistStore(store);
export default store;
