import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ExploreUserList from '../ExploreUserList';
import { BrowserRouter } from 'react-router-dom';

const mockUsers = [
    {
        _id: '1',
        username: 'user1',
        name: 'User One',
        profileImage: 'img1.jpg',
        bio: 'Bio 1',
        profession: 'Dev',
        followersCount: 10
    },
    {
        _id: '2',
        username: 'user2',
        name: 'User Two',
        profileImage: 'img2.jpg',
        bio: 'Bio 2',
        profession: 'Designer',
        followersCount: 20
    }
];

const renderWithRouter = (ui) => {
    return render(
        <BrowserRouter>
            {ui}
        </BrowserRouter>
    );
};

describe('ExploreUserList Component', () => {
    test('renders list of users', () => {
        renderWithRouter(
            <ExploreUserList 
                users={mockUsers} 
                onFollow={jest.fn()} 
                onUnfollow={jest.fn()} 
            />
        );

        expect(screen.getByText('User One')).toBeInTheDocument();
        expect(screen.getByText('User Two')).toBeInTheDocument();
    });

    test('shows "Carica altri" button when hasMore is true', () => {
        renderWithRouter(
            <ExploreUserList 
                users={mockUsers} 
                hasMore={true} 
                onFollow={jest.fn()} 
                onUnfollow={jest.fn()} 
            />
        );

        expect(screen.getByText('Carica altri')).toBeInTheDocument();
    });

    test('does not show "Carica altri" button when hasMore is false', () => {
        renderWithRouter(
            <ExploreUserList 
                users={mockUsers} 
                hasMore={false} 
                onFollow={jest.fn()} 
                onUnfollow={jest.fn()} 
            />
        );

        expect(screen.queryByText('Carica altri')).not.toBeInTheDocument();
    });

    test('calls onLoadMore when "Carica altri" is clicked', () => {
        const handleLoadMore = jest.fn();
        renderWithRouter(
            <ExploreUserList 
                users={mockUsers} 
                hasMore={true} 
                onLoadMore={handleLoadMore} 
                onFollow={jest.fn()} 
                onUnfollow={jest.fn()} 
            />
        );

        fireEvent.click(screen.getByText('Carica altri'));
        expect(handleLoadMore).toHaveBeenCalledTimes(1);
    });

    test('shows loading state for "Carica altri" button', () => {
        renderWithRouter(
            <ExploreUserList 
                users={mockUsers} 
                hasMore={true} 
                isLoadMoreLoading={true} 
                onFollow={jest.fn()} 
                onUnfollow={jest.fn()} 
            />
        );

        expect(screen.getByText('Caricamento...')).toBeInTheDocument();
        const loadMoreButton = screen.getByText('Caricamento...').closest('button');
        expect(loadMoreButton).toBeDisabled();
    });

    test('renders empty state when users array is empty and not loading', () => {
        renderWithRouter(
            <ExploreUserList 
                users={[]} 
                isLoading={false} 
                onFollow={jest.fn()} 
                onUnfollow={jest.fn()} 
            />
        );

        expect(screen.getByText('Nessun utente da scoprire al momento')).toBeInTheDocument();
    });

    test('renders skeletons when loading and users array is empty', () => {
        const { container } = renderWithRouter(
            <ExploreUserList 
                users={[]} 
                isLoading={true} 
                onFollow={jest.fn()} 
                onUnfollow={jest.fn()} 
            />
        );

        // Check for pulse animation class which indicates skeleton
        const skeletons = container.querySelectorAll('.animate-pulse');
        expect(skeletons.length).toBeGreaterThan(0);
    });
});
