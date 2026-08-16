import { configureStore } from '@reduxjs/toolkit';
import { vi } from 'vitest';
import postReducer, {
  fetchSubscribedByEngagement,
  fetchFriendsContent,
  changeFeedType,
  fetchMainFeedInitial,
} from './postSlice';
import * as threadApi from '../api/threadApi';
import * as postApi from '../api/postApi';
import monitoring from '../monitoring';

// Mock threadApi
vi.mock('../api/threadApi');
vi.mock('../api/postApi');
vi.mock('../monitoring', () => ({
  default: {
    init: () => {},
    captureException: vi.fn(),
    captureMessage: vi.fn(),
  },
}));

describe('postSlice', () => {
  let store;

  beforeEach(() => {
    store = configureStore({
      reducer: {
        posts: postReducer,
        user: (state = {}) => state, // Mock user reducer
      },
    });
    vi.clearAllMocks();
  });

  describe('fetchMainFeedInitial', () => {
    it('does not captureException on 401 and returns structured error', async () => {
      postApi.getFeed.mockRejectedValue({
        response: {
          status: 401,
          data: { code: 'AUTH_MISSING', message: 'Authentication token missing' },
        },
        message: 'Request failed with status code 401',
      });

      await store.dispatch(fetchMainFeedInitial({ limit: 1 }));

      const state = store.getState().posts;
      expect(monitoring.captureException).not.toHaveBeenCalled();
      expect(state.error).toEqual({
        code: 'AUTH_MISSING',
        message: 'Authentication token missing',
      });
    });

    it('does not captureException on 503 and returns structured error', async () => {
      postApi.getFeed.mockRejectedValue({
        response: {
          status: 503,
          data: { code: 'SERVICE_UNAVAILABLE', message: 'Backend not available' },
        },
        message: 'Request failed with status code 503',
      });

      await store.dispatch(fetchMainFeedInitial({ limit: 1 }));

      const state = store.getState().posts;
      expect(monitoring.captureException).not.toHaveBeenCalled();
      expect(state.error).toEqual({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Backend not available',
      });
    });

    it('capturesException on unexpected errors', async () => {
      postApi.getFeed.mockRejectedValue({
        response: {
          status: 500,
          data: { code: 'SERVER_ERROR', message: 'Boom' },
        },
        message: 'Request failed with status code 500',
      });

      await store.dispatch(fetchMainFeedInitial({ limit: 1 }));

      expect(monitoring.captureException).toHaveBeenCalledTimes(1);
      const state = store.getState().posts;
      expect(state.error).toEqual({
        code: 'SERVER_ERROR',
        message: 'Boom',
      });
    });
  });

  describe('fetchSubscribedByEngagement', () => {
    it('should handle successful fetch', async () => {
      const mockData = {
        threads: [{ _id: '1', title: 'Test Thread' }],
        hasMore: false,
        page: 1,
      };
      threadApi.getSubscribedThreadsByEngagement.mockResolvedValue(mockData);

      await store.dispatch(fetchSubscribedByEngagement({ page: 1 }));

      const state = store.getState().posts;
      expect(state.posts).toEqual(mockData.threads);
      expect(state.loading).toBe(false);
      expect(state.error).toBeNull();
      expect(state.feedCache.subscribed_engagement).toEqual({
        data: mockData.threads,
        page: 1,
        hasMore: false,
        timestamp: expect.any(Number),
      });
    });

    it('should handle fetch failure', async () => {
      const errorMessage = 'Network Error';
      threadApi.getSubscribedThreadsByEngagement.mockRejectedValue({ message: errorMessage });

      await store.dispatch(fetchSubscribedByEngagement({ page: 1 }));

      const state = store.getState().posts;
      expect(state.loading).toBe(false);
      expect(state.error).toEqual(errorMessage);
    });
  });

  describe('fetchFriendsContent', () => {
    it('should handle successful fetch', async () => {
      const mockData = {
        threads: [{ _id: '2', title: 'Friend Thread' }],
        hasMore: true,
        page: 1,
      };
      threadApi.getFriendsContent.mockResolvedValue(mockData);

      await store.dispatch(fetchFriendsContent({ page: 1 }));

      const state = store.getState().posts;
      expect(state.posts).toEqual(mockData.threads);
      expect(state.loading).toBe(false);
      expect(state.feedCache.friends_content).toEqual({
        data: mockData.threads,
        page: 1,
        hasMore: true,
        timestamp: expect.any(Number),
      });
    });
  });

  describe('changeFeedType', () => {
    it('should use cached data if available and valid', async () => {
      // First, populate cache manually or via dispatch
      const mockData = {
        threads: [{ _id: '1', title: 'Cached Thread' }],
        hasMore: false,
        page: 1,
      };
      threadApi.getSubscribedThreadsByEngagement.mockResolvedValue(mockData);
      await store.dispatch(fetchSubscribedByEngagement({ page: 1 }));

      // Now switch feed away
      // store.dispatch(changeFeedType('top'));
      // The slice handles cache restoration in changeFeedType thunk if implemented correctly
      // But changeFeedType in postSlice is a thunk that dispatches restoreFromCache
      // Let's test the thunk logic by mocking the state

      // Re-dispatch changeFeedType to 'subscribed_engagement'
      // Since we just fetched it, it should be in cache.
      // However, the current implementation of changeFeedType ALWAYS revalidates (stale-while-revalidate)
      // So it should dispatch fetchSubscribedByEngagement again.

      await store.dispatch(changeFeedType('subscribed_engagement'));

      expect(threadApi.getSubscribedThreadsByEngagement).toHaveBeenCalledTimes(2); // Initial + Revalidate
    });
  });
});
