import React from 'react';
import { render, screen } from '@testing-library/react';
import Home from '../Home';
import useCurrentUser from '../../hooks/useCurrentUser';

// Mock hook
jest.mock('../../hooks/useCurrentUser');

// Mock child components
jest.mock('../../components/Feed/CreatePost', () => () => <div data-testid="create-post">Create Post Component</div>);
jest.mock('../../components/Feed/PostFeed', () => () => <div data-testid="post-feed">Post Feed Component</div>);

describe('Home Page', () => {
    it('renders the feed title', () => {
        useCurrentUser.mockReturnValue({ currentUser: null });
        render(<Home />);
        expect(screen.getByText(/Bacheca/i)).toBeInTheDocument();
    });

    it('renders CreatePost only when user is logged in', () => {
        // Logged in
        useCurrentUser.mockReturnValue({ currentUser: { id: '1', username: 'testuser' } });
        const { rerender } = render(<Home />);
        expect(screen.getByTestId('create-post')).toBeInTheDocument();

        // Logged out
        useCurrentUser.mockReturnValue({ currentUser: null });
        rerender(<Home />);
        expect(screen.queryByTestId('create-post')).not.toBeInTheDocument();
    });

    it('always renders PostFeed', () => {
        useCurrentUser.mockReturnValue({ currentUser: null });
        render(<Home />);
        expect(screen.getByTestId('post-feed')).toBeInTheDocument();
    });

    it('renders both CreatePost and PostFeed when logged in', () => {
        useCurrentUser.mockReturnValue({ currentUser: { id: '1', username: 'testuser' } });
        render(<Home />);
        expect(screen.getByTestId('create-post')).toBeInTheDocument();
        expect(screen.getByTestId('post-feed')).toBeInTheDocument();
    });
});
