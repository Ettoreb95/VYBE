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
import storage from 'redux-persist/lib/storage';

import userReducer from './userSlice';
import postReducer from './postSlice';
import threadReducer from './threadSlice';
import messagesReducer from './messagesSlice';
import favoritesReducer from './favoritesSlice';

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
