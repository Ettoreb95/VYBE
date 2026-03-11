import React from 'react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../tests/testUtils.jsx';
import PostCard from '../Post/PostCard.jsx';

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
    const utils = renderWithProviders(<PostCard post={post} />, { preloadedState: preloaded });
    const { store } = utils;
    const spy = vi.spyOn(store, 'dispatch');

    // First action button is like
    const btns = utils.container.querySelectorAll('button');
    const likeBtn = btns[0];
    await user.click(likeBtn);

    expect(spy).toHaveBeenCalled();
    const dispatchedTypes = spy.mock.calls.map(([action]) => action.type || action?.meta?.type);
    expect(
      dispatchedTypes.some((t) => typeof t === 'string' && t.includes('posts/toggleLike')),
    ).toBe(true);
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
    const utils = renderWithProviders(<PostCard post={post} />, { preloadedState: preloaded });

    // Bookmark is the last action button in the row
    const btns = utils.container.querySelectorAll('button');
    const bookmarkBtn = btns[btns.length - 1];
    await user.click(bookmarkBtn);

    // Bookmarked class should be applied
    expect(bookmarkBtn.className).toMatch(/text-\[var\(--accent\)\]/);
  });
});
