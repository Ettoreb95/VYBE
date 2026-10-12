import React from 'react';
import { vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createTestStore, renderWithProviders } from '../../../tests/testUtils.jsx';
import * as favoritesApi from '../../api/favoritesApi';
import PostCard from '../Post/PostCard.jsx';

vi.mock('../../api/favoritesApi', () => ({
  addFavorite: vi.fn().mockResolvedValue({ success: true }),
  removeFavorite: vi.fn().mockResolvedValue({ success: true }),
  getFavorites: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../api/postApi', () => ({
  sharePost: vi.fn().mockResolvedValue({ success: true }),
}));

describe('PostCard Component - like, share, bookmark', () => {
  const post = {
    _id: 'p1',
    content: 'Test post',
    author: { username: 'DemoUser' },
    likes: [],
    comments: [],
    createdAt: new Date().toISOString(),
  };
  const preloaded = {
    user: { currentUser: { _id: 'u1', username: 'DemoUser' } },
    posts: {
      posts: [post],
      loading: false,
      initialLoading: false,
      isRefreshing: false,
      currentFeed: 'all',
      page: 1,
      hasMore: false,
      nextCursor: null,
      error: null,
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
  };

  test('dispatches like toggle on click', async () => {
    const user = userEvent.setup();
    const store = createTestStore(preloaded);
    const spy = vi.spyOn(store, 'dispatch');
    const utils = renderWithProviders(<PostCard post={post} />, { store });

    // First action button is like
    const btns = utils.container.querySelectorAll('button');
    const likeBtn = btns[0];
    await user.click(likeBtn);

    expect(spy).toHaveBeenCalled();
    expect(typeof spy.mock.calls[0][0]).toBe('function');
  });

  test('copies share link to clipboard', async () => {
    const user = userEvent.setup();
    const writeSpy = vi.spyOn(navigator.clipboard, 'writeText');
    const { getByText } = renderWithProviders(<PostCard post={post} />, {
      preloadedState: preloaded,
    });

    await user.click(getByText(/Condividi/i));
    expect(writeSpy).toHaveBeenCalled();
  });

  test('toggles bookmark state on click', async () => {
    const user = userEvent.setup();
    const { store, container } = renderWithProviders(<PostCard post={post} />, {
      preloadedState: preloaded,
    });

    // Bookmark is the last action button in the row
    const btns = container.querySelectorAll('button');
    const bookmarkBtn = btns[btns.length - 1];
    await user.click(bookmarkBtn);

    // API should be called
    await waitFor(() => {
      expect(favoritesApi.addFavorite).toHaveBeenCalledWith('p1');
    });

    // Store should have the bookmarked id
    await waitFor(() => {
      expect(store.getState().bookmarks.bookmarkedIds).toContain('p1');
    });

    // Bookmarked class should be applied
    await waitFor(
      () => {
        const btnsAfter = container.querySelectorAll('button');
        const bookmarkBtnAfter = btnsAfter[btnsAfter.length - 1];
        expect(bookmarkBtnAfter.className).toMatch(/text-\[var\(--accent\)\]/);
      },
      { timeout: 3000 },
    );
  });
});
