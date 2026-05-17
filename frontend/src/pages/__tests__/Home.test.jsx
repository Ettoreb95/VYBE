import React from 'react';
import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../../contexts/LanguageContext';
import Home from '../Home';

vi.mock('../../api/client', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: { success: true, users: [] } }),
  },
}));

vi.mock('../../redux/postSlice', () => ({
  fetchMainFeedInitial: () => ({ type: 'posts/fetchMainFeedInitial' }),
  fetchMainFeedMore: () => ({ type: 'posts/fetchMainFeedMore' }),
}));

// Mock child components
vi.mock('../../components/Feed/CreatePost', () => ({
  default: () => <div data-testid="create-post">Create Post Component</div>,
}));
vi.mock('../../components/Post/PostCard', () => ({
  default: ({ post, className }) => (
    <div data-testid="post-card" className={className}>
      {post.content}
    </div>
  ),
}));

const createStore = (preloadedState) =>
  configureStore({
    reducer: {
      user: (state = {}) => state,
      posts: (state = {}) => state,
    },
    preloadedState,
  });

const renderHome = (preloadedState) => {
  const store = createStore(preloadedState);
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <Home />
        </LanguageProvider>
      </MemoryRouter>
    </Provider>,
  );
};

describe('Home Page', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = false;
    globalThis.__VYBE_TEST_I18N__ = {
      resources: {
        it: {
          explore: {
            action: { visitProfile: 'Visita profilo' },
          },
          rightSidebar: {
            whoToFollowTitle: 'Chi seguire',
          },
        },
      },
    };
    document.cookie = 'vybe_lang=it; Path=/';
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    delete globalThis.__VYBE_TEST_I18N__;
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
  });

  it('renders the suggestions section', () => {
    renderHome({
      user: { currentUser: null },
      posts: {
        posts: [],
        initialLoading: false,
        isRefreshing: false,
        hasMore: false,
        nextCursor: null,
      },
    });
    expect(screen.getByText(/Chi seguire/i)).toBeInTheDocument();
  });

  it('renders CreatePost only when user is logged in', () => {
    const { unmount } = renderHome({
      user: { currentUser: { _id: '1', username: 'testuser' } },
      posts: {
        posts: [],
        initialLoading: false,
        isRefreshing: false,
        hasMore: false,
        nextCursor: null,
      },
    });
    expect(screen.getByTestId('create-post')).toBeInTheDocument();

    unmount();
    renderHome({
      user: { currentUser: null },
      posts: {
        posts: [],
        initialLoading: false,
        isRefreshing: false,
        hasMore: false,
        nextCursor: null,
      },
    });
    expect(screen.queryByTestId('create-post')).not.toBeInTheDocument();
  });

  it('renders posts from store', () => {
    renderHome({
      user: { currentUser: null },
      posts: {
        posts: [{ _id: 'p1', content: 'Hello' }],
        initialLoading: false,
        isRefreshing: false,
        hasMore: false,
        nextCursor: null,
      },
    });
    expect(screen.getByTestId('post-card')).toHaveTextContent('Hello');
    expect(screen.getByTestId('post-card')).toHaveClass('feed-item');
  });
});
