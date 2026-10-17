import React from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import userReducer from '@/redux/userSlice';
import postsReducer from '@/redux/postSlice';
import threadsReducer from '@/redux/threadSlice';
import messagesReducer from '@/redux/messagesSlice';
import favoritesReducer from '@/redux/favoritesSlice';
import notificationsReducer from '@/redux/notificationsSlice';
import bookmarksReducer from '@/redux/bookmarksSlice';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ToastProvider } from '@/components/ToastProvider';

export function createTestStore(preloadedState) {
  return configureStore({
    reducer: {
      user: userReducer,
      posts: postsReducer,
      threads: threadsReducer,
      messages: messagesReducer,
      favorites: favoritesReducer,
      notifications: notificationsReducer,
      bookmarks: bookmarksReducer,
    },
    preloadedState,
  });
}

export function renderWithProviders(ui, { route = '/', store, preloadedState } = {}) {
  const usedStore = store || createTestStore(preloadedState);
  const Wrapper = ({ children }) => (
    <Provider store={usedStore}>
      <LanguageProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
        </ToastProvider>
      </LanguageProvider>
    </Provider>
  );
  return { store: usedStore, ...render(ui, { wrapper: Wrapper }) };
}
