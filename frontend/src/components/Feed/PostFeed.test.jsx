import React from 'react';
import { vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import PostFeed from './PostFeed';
import postReducer from '../../redux/postSlice';
import * as postActions from '../../redux/postSlice';
import { LanguageProvider } from '../../contexts/LanguageContext';

vi.mock('../../redux/postSlice', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    changeFeedType: vi.fn((payload) => ({ type: 'posts/changeFeedType', payload })),
    fetchMorePosts: vi.fn((payload) => ({ type: 'posts/fetchMorePosts', payload })),
  };
});

// Mock child components to simplify testing
vi.mock('./PostItem', () => ({ default: () => <div data-testid="post-item">Post Item</div> }));
vi.mock('./PostSkeleton', () => ({
  default: () => <div data-testid="post-skeleton">Skeleton</div>,
}));

// Mock IntersectionObserver
beforeEach(() => {
  class MockIntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.IntersectionObserver = MockIntersectionObserver;
});

describe('PostFeed', () => {
  let store;

  beforeEach(() => {
    store = configureStore({
      reducer: {
        posts: postReducer,
        user: (state = { currentUser: { _id: '1' } }) => state,
      },
    });
    vi.spyOn(postActions, 'changeFeedType');
  });

  const renderComponent = () =>
    render(
      <Provider store={store}>
        <MemoryRouter>
          <LanguageProvider>
            <PostFeed />
          </LanguageProvider>
        </MemoryRouter>
      </Provider>,
    );

  it('renders tabs correctly', () => {
    renderComponent();
    expect(screen.getByText('Rilevanti')).toBeInTheDocument();
    expect(screen.getByText('Amici')).toBeInTheDocument();
  });

  it('switches tabs and dispatches changeFeedType', () => {
    renderComponent();
    const friendsTab = screen.getByText('Amici');
    fireEvent.click(friendsTab);

    expect(postActions.changeFeedType).toHaveBeenCalledWith({
      feedType: 'friends_content',
      timeRange: 'all',
    });
  });

  it('shows loading skeleton when initial loading', () => {
    store = configureStore({
      reducer: {
        posts: (state = { posts: [], loading: true, feedCache: {} }) => state,
        user: (state = {}) => state,
      },
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <PostFeed />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getAllByTestId('post-skeleton')).toHaveLength(3);
  });

  it('shows error message when error occurs', () => {
    store = configureStore({
      reducer: {
        posts: (state = { posts: [], loading: false, error: 'Test Error', feedCache: {} }) => state,
        user: (state = {}) => state,
      },
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <PostFeed />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText(/Test Error/i)).toBeInTheDocument();
  });
});
