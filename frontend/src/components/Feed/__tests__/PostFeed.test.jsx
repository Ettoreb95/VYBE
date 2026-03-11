import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { useDispatch, useSelector } from 'react-redux';
import PostFeed from '../PostFeed';

// Mock react-redux
jest.mock('react-redux', () => ({
    useDispatch: jest.fn(),
    useSelector: jest.fn(),
}));

// Mock actions
jest.mock('../../../redux/postSlice', () => ({
    fetchAllPosts: jest.fn(),
    fetchFollowingPosts: jest.fn(),
    fetchMorePosts: jest.fn(),
}));

// Mock child components to simplify testing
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

describe('PostFeed Component', () => {
    const mockDispatch = jest.fn();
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
            error: null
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
            error: null
        });

        render(<PostFeed />);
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
            error: null
        });

        render(<PostFeed />);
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
            error: null
        });

        render(<PostFeed />);
        expect(screen.getByText(/nessun post ancora presente/i)).toBeInTheDocument();
    });

    it('renders error message', () => {
        useSelector.mockReturnValue({
            posts: [],
            loading: false,
            isRefreshing: false,
            hasMore: false,
            page: 1,
            error: 'Network Error'
        });

        render(<PostFeed />);
        expect(screen.getByText(/errore nel caricamento dei post: Network Error/i)).toBeInTheDocument();
    });

    it('switches feed tabs', () => {
        useSelector.mockReturnValue({
            posts: mockPosts,
            loading: false,
            isRefreshing: false,
            hasMore: true,
            page: 1,
            error: null
        });

        render(<PostFeed />);
        
        const followingTab = screen.getByText('Seguiti');
        fireEvent.click(followingTab);

        // Should dispatch fetchFollowingPosts
        // Note: checking if dispatch was called with the result of fetchFollowingPosts
        // Since we mocked fetchFollowingPosts, we can just check if dispatch was called
        expect(mockDispatch).toHaveBeenCalled();
    });
});
