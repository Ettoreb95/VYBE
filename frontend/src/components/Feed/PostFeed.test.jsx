
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import PostFeed from './PostFeed';
import postReducer from '../../redux/postSlice';
import * as postActions from '../../redux/postSlice';

// Mock child components to simplify testing
jest.mock('./PostItem', () => () => <div data-testid="post-item">Post Item</div>);
jest.mock('./PostSkeleton', () => () => <div data-testid="post-skeleton">Skeleton</div>);

// Mock IntersectionObserver
beforeEach(() => {
    // IntersectionObserver isn't available in test environment
    const mockIntersectionObserver = jest.fn();
    mockIntersectionObserver.mockReturnValue({
        observe: () => null,
        unobserve: () => null,
        disconnect: () => null
    });
    window.IntersectionObserver = mockIntersectionObserver;
});

describe('PostFeed', () => {
    let store;

    beforeEach(() => {
        store = configureStore({
            reducer: {
                posts: postReducer,
                user: (state = { currentUser: { _id: '1' } }) => state
            }
        });
        jest.spyOn(postActions, 'changeFeedType');
    });

    const renderComponent = () => render(
        <Provider store={store}>
            <MemoryRouter>
                <PostFeed />
            </MemoryRouter>
        </Provider>
    );

    it('renders tabs correctly', () => {
        renderComponent();
        expect(screen.getByText('Per te')).toBeInTheDocument();
        expect(screen.getByText('Seguiti')).toBeInTheDocument();
        expect(screen.getByText('Rilevanti')).toBeInTheDocument();
        expect(screen.getByText('Amici')).toBeInTheDocument();
    });

    it('switches tabs and dispatches changeFeedType', () => {
        renderComponent();
        const friendsTab = screen.getByText('Amici');
        fireEvent.click(friendsTab);
        
        expect(postActions.changeFeedType).toHaveBeenCalledWith('friends_content');
    });

    it('shows loading skeleton when initial loading', () => {
        store = configureStore({
            reducer: {
                posts: (state = { posts: [], loading: true, feedCache: {} }) => state,
                user: (state = {}) => state
            }
        });
        render(
            <Provider store={store}>
                <MemoryRouter>
                    <PostFeed />
                </MemoryRouter>
            </Provider>
        );
        expect(screen.getAllByTestId('post-skeleton')).toHaveLength(3);
    });

    it('shows error message when error occurs', () => {
        store = configureStore({
            reducer: {
                posts: (state = { posts: [], loading: false, error: 'Test Error', feedCache: {} }) => state,
                user: (state = {}) => state
            }
        });
        render(
            <Provider store={store}>
                <MemoryRouter>
                    <PostFeed />
                </MemoryRouter>
            </Provider>
        );
        expect(screen.getByText(/Test Error/i)).toBeInTheDocument();
    });
});
