import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import PostFeed from '../PostFeed';
import postReducer from '../../../redux/postSlice';
import * as threadApi from '../../../api/threadApi';
import { LanguageProvider } from '../../../contexts/LanguageContext';

vi.mock('../../../api/threadApi');
vi.mock('../PostItem', () => ({
  __esModule: true,
  default: () => <div data-testid="post-item">Item</div>,
}));
vi.mock('../PostSkeleton', () => ({
  __esModule: true,
  default: () => <div data-testid="post-skeleton">Loading...</div>,
}));

const renderWithProviders = (ui, { preloadedPosts } = {}) => {
  const store = configureStore({
    reducer: { posts: postReducer, user: (s = { currentUser: { _id: 'u1' } }) => s },
    preloadedState: preloadedPosts ? { posts: preloadedPosts } : undefined,
  });
  return render(
    <Provider store={store}>
      <LanguageProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </LanguageProvider>
    </Provider>,
  );
};

describe('PostFeed loading/error states', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('render base: mostra tab del feed', () => {
    renderWithProviders(<PostFeed />, {
      preloadedPosts: {
        posts: [],
        loading: false,
        isRefreshing: false,
        currentFeed: 'all',
        page: 1,
        hasMore: true,
        nextCursor: null,
        error: null,
        initialLoading: false,
        createStatus: 'idle',
        createError: null,
        feedCache: {
          top: null,
          following: null,
          all: null,
          subscribed_engagement: null,
          friends_content: null,
        },
      },
    });
    expect(screen.getByText(/Rilevanti|Relevant/i)).toBeInTheDocument();
    expect(screen.getByText(/Amici|Friends/i)).toBeInTheDocument();
  });

  it('stato error: mostra callout errore quando API fallisce', async () => {
    threadApi.getSubscribedThreadsByEngagement.mockRejectedValueOnce(new Error('boom'));
    renderWithProviders(<PostFeed initialFeedType="subscribed_engagement" />);
    await waitFor(() =>
      expect(
        screen.getByText(/Impossibile caricare i post|Unable to load posts/i),
      ).toBeInTheDocument(),
    );
  });
});
