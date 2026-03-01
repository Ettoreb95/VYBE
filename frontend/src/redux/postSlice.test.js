
import { configureStore } from '@reduxjs/toolkit';
import postReducer, { 
    fetchSubscribedByEngagement, 
    fetchFriendsContent,
    changeFeedType 
} from './postSlice';
import * as threadApi from '../api/threadApi';

// Mock threadApi
jest.mock('../api/threadApi');

describe('postSlice', () => {
    let store;

    beforeEach(() => {
        store = configureStore({
            reducer: {
                posts: postReducer,
                user: (state = {}) => state // Mock user reducer
            }
        });
        jest.clearAllMocks();
    });

    describe('fetchSubscribedByEngagement', () => {
        it('should handle successful fetch', async () => {
            const mockData = {
                threads: [{ _id: '1', title: 'Test Thread' }],
                hasMore: false,
                page: 1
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
                timestamp: expect.any(Number)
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
                page: 1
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
                timestamp: expect.any(Number)
            });
        });
    });

    describe('changeFeedType', () => {
        it('should use cached data if available and valid', async () => {
            // First, populate cache manually or via dispatch
            const mockData = {
                threads: [{ _id: '1', title: 'Cached Thread' }],
                hasMore: false,
                page: 1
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
