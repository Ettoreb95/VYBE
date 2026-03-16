import React from 'react';
import { vi } from 'vitest';
import PropTypes from 'prop-types';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import PostFeed from '../PostFeed';
import postReducer from '../../../redux/postSlice';
import * as postApi from '../../../api/postApi';
import * as threadApi from '../../../api/threadApi';
import { LanguageProvider } from '../../../contexts/LanguageContext';

// Mock dependencies
vi.mock('../../../api/postApi');
vi.mock('../../../api/threadApi');
vi.mock('../PostItem', () => {
  const MockPostItem = ({ post }) => <div data-testid="post-item">{post.content}</div>;
  MockPostItem.propTypes = {
    post: PropTypes.object,
  };
  return { __esModule: true, default: MockPostItem };
});
vi.mock('../PostSkeleton', () => ({
  default: () => <div data-testid="post-skeleton">Loading...</div>,
}));

const createTestStore = () =>
  configureStore({
    reducer: {
      posts: postReducer,
      user: (state = { currentUser: { _id: 'u1' } }) => state,
    },
  });

describe('Feed Integration Tests', () => {
  let store;

  beforeEach(() => {
    store = createTestStore();
    jest.clearAllMocks();

    // Default mock implementations to avoid undefined errors
    postApi.getTopPosts.mockResolvedValue({ posts: [] });
    postApi.getFollowingPosts.mockResolvedValue({ posts: [] });
    postApi.getAllPosts.mockResolvedValue({ posts: [] });
    threadApi.getSubscribedThreadsByEngagement.mockResolvedValue({
      threads: [],
      hasMore: false,
      page: 1,
    });
    threadApi.getFriendsContent.mockResolvedValue({ threads: [], hasMore: false, page: 1 });
  });

  it('loads "Rilevanti" feed by default', async () => {
    threadApi.getSubscribedThreadsByEngagement.mockResolvedValue({
      threads: [{ _id: '1', content: 'Engaging Thread', engagementScore: 10 }],
      hasMore: false,
      page: 1,
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/']}>
          <LanguageProvider>
            <PostFeed />
          </LanguageProvider>
        </MemoryRouter>
      </Provider>,
    );

    // Check active tab
    expect(screen.getByText('Rilevanti')).toHaveClass('bg-[var(--accent)]');

    // Wait for post to appear
    await waitFor(() => {
      expect(screen.getByText('Engaging Thread')).toBeInTheDocument();
    });

    expect(threadApi.getSubscribedThreadsByEngagement).toHaveBeenCalled();
  });

  it('switches to "Amici" and fetches friends content with time filter', async () => {
    threadApi.getFriendsContent.mockResolvedValue({
      threads: [{ _id: '3', content: 'Friend Post' }],
      hasMore: false,
      page: 1,
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/']}>
          <LanguageProvider>
            <PostFeed />
          </LanguageProvider>
        </MemoryRouter>
      </Provider>,
    );

    // Click Amici tab
    const tab = screen.getByText('Amici');
    fireEvent.click(tab);

    await waitFor(() => {
      expect(screen.getByText('Amici')).toHaveClass('bg-[var(--accent)]');
      expect(screen.getByText('Friend Post')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(threadApi.getFriendsContent).toHaveBeenCalled();
    });
  });

  it('displays error message when fetch fails', async () => {
    threadApi.getSubscribedThreadsByEngagement.mockRejectedValue({ message: 'Network Error' });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/']}>
          <LanguageProvider>
            <PostFeed />
          </LanguageProvider>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Impossibile caricare i post/i)).toBeInTheDocument();
    });
  });
});
