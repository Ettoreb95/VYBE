import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import PostFeed from '../PostFeed';
import postReducer from '../../../redux/postSlice';
import * as postApi from '../../../api/postApi';
import * as threadApi from '../../../api/threadApi';

// Mock dependencies
jest.mock('../../../api/postApi');
jest.mock('../../../api/threadApi');
jest.mock('../PostItem', () => {
    const React = require('react');
    const PropTypes = require('prop-types');
    const MockPostItem = ({ post }) => <div data-testid="post-item">{post.content}</div>;
    MockPostItem.propTypes = {
        post: PropTypes.object,
    };
    return MockPostItem;
});
jest.mock('../PostSkeleton', () => () => <div data-testid="post-skeleton">Loading...</div>);

const createTestStore = () => configureStore({
    reducer: {
        posts: postReducer,
        user: (state = { currentUser: { _id: 'u1' } }) => state
    }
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
        threadApi.getSubscribedThreadsByEngagement.mockResolvedValue({ threads: [], hasMore: false, page: 1 });
        threadApi.getFriendsContent.mockResolvedValue({ threads: [], hasMore: false, page: 1 });
    });

    it('loads "Rilevanti" feed by default', async () => {
        threadApi.getSubscribedThreadsByEngagement.mockResolvedValue({ 
            threads: [{ _id: '1', content: 'Engaging Thread', engagementScore: 10 }],
            hasMore: false, 
            page: 1 
        });
        
        render(
            <Provider store={store}>
                <PostFeed />
            </Provider>
        );

        // Check active tab
        expect(screen.getByText('Rilevanti')).toHaveClass('bg-[var(--accent-soft)]');
        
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
            page: 1
        });

        render(
            <Provider store={store}>
                <PostFeed />
            </Provider>
        );

        // Click Amici tab
        const tab = screen.getByText('Amici');
        fireEvent.click(tab);

        await waitFor(() => {
            expect(screen.getByText('Amici')).toHaveClass('bg-[var(--accent-soft)]');
            expect(screen.getByText('Friend Post')).toBeInTheDocument();
        });

        // Check filter presence
        const select = screen.getByRole('combobox');
        expect(select).toBeInTheDocument();
        expect(select.value).toBe('all');

        // Change filter
        fireEvent.change(select, { target: { value: '7d' } });

        await waitFor(() => {
            expect(threadApi.getFriendsContent).toHaveBeenCalledWith(1, 100, '7d');
        });
    });

    it('displays error message when fetch fails', async () => {
        threadApi.getSubscribedThreadsByEngagement.mockRejectedValue({ message: 'Network Error' });

        render(
            <Provider store={store}>
                <PostFeed />
            </Provider>
        );

        await waitFor(() => {
            expect(screen.getByText(/Impossibile caricare i post/i)).toBeInTheDocument();
        });
    });
});
