import React from 'react';
import { vi } from 'vitest';
import PropTypes from 'prop-types';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useDispatch, useSelector } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import PostFeed from '../PostFeed';
import { LanguageProvider } from '../../../contexts/LanguageContext';

// Mock react-redux
vi.mock('react-redux', () => ({
  useDispatch: vi.fn(),
  useSelector: vi.fn(),
}));

// Mock actions
vi.mock('../../../redux/postSlice', () => ({
  fetchAllPosts: vi.fn(),
  fetchFollowingPosts: vi.fn(),
  fetchMorePosts: vi.fn(),
  changeFeedType: vi.fn(),
}));

// Mock child components to simplify testing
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

describe('PostFeed Component', () => {
  const mockDispatch = vi.fn();
  const mockPosts = [
    { _id: '1', content: 'Post 1', author: { username: 'user1' } },
    { _id: '2', content: 'Post 2', author: { username: 'user2' } },
  ];

  beforeEach(() => {
    useDispatch.mockReturnValue(mockDispatch);
    // Default selector state
    useSelector.mockReturnValue({
      posts: [],
      loading: false,
      isRefreshing: false,
      hasMore: true,
      page: 1,
      error: null,
    });
    mockDispatch.mockClear();
  });

  it('renders loading skeletons on initial load', () => {
    useSelector.mockReturnValue({
      posts: [],
      loading: true,
      isRefreshing: false,
      hasMore: true,
      page: 1,
      error: null,
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <PostFeed />
        </LanguageProvider>
      </MemoryRouter>,
    );
    const skeletons = screen.getAllByTestId('post-skeleton');
    expect(skeletons).toHaveLength(3);
  });

  it('renders posts when data is available', () => {
    useSelector.mockReturnValue({
      posts: mockPosts,
      loading: false,
      isRefreshing: false,
      hasMore: true,
      page: 1,
      error: null,
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <PostFeed />
        </LanguageProvider>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('feed-pillbar').className).toContain('scrollbar-hide');
    expect(screen.getAllByTestId('post-item')).toHaveLength(2);
    expect(screen.getByText('Post 1')).toBeInTheDocument();
    expect(screen.getByText('Post 2')).toBeInTheDocument();
  });

  it('renders empty state message', () => {
    useSelector.mockReturnValue({
      posts: [],
      loading: false,
      isRefreshing: false,
      hasMore: false,
      page: 1,
      error: null,
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <PostFeed />
        </LanguageProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText(/nessun risultato/i)).toBeInTheDocument();
    expect(screen.getByText(/nessun thread rilevante trovato/i)).toBeInTheDocument();
  });

  it('renders error message', () => {
    useSelector.mockReturnValue({
      posts: [],
      loading: false,
      isRefreshing: false,
      hasMore: false,
      page: 1,
      error: 'Network Error',
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <PostFeed />
        </LanguageProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText(/impossibile caricare i post/i)).toBeInTheDocument();
    expect(screen.getByText(/Network Error/i)).toBeInTheDocument();
  });

  it('switches feed tabs', async () => {
    useSelector.mockReturnValue({
      posts: mockPosts,
      loading: false,
      isRefreshing: false,
      hasMore: true,
      page: 1,
      error: null,
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <PostFeed />
        </LanguageProvider>
      </MemoryRouter>,
    );

    const relevantTab = screen.getByText('Rilevanti');
    const friendsTab = screen.getByText('Amici');

    expect(relevantTab).toHaveClass('bg-[var(--accent)]');
    fireEvent.click(friendsTab);
    await waitFor(() => {
      const rel = screen.getByText('Rilevanti');
      const fri = screen.getByText('Amici');
      expect(rel).not.toHaveClass('bg-[var(--accent)]');
      expect(fri).toHaveClass('bg-[var(--accent)]');
    });
  });
});
