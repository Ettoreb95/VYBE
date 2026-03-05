import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Header from '../Header';
import useCurrentUser from '../../../hooks/useCurrentUser';
import { useDispatch, useSelector } from 'react-redux';
import '@testing-library/jest-dom';

// Mock hooks
jest.mock('../../../hooks/useCurrentUser');
jest.mock('react-redux', () => ({
    useDispatch: jest.fn(),
    useSelector: jest.fn(),
}));
jest.mock('../../icons/VybeIcons', () => ({
    SearchIcon: () => <span data-testid="search-icon">SearchIcon</span>,
    NotificationsIcon: () => <span data-testid="notifications-icon">NotificationsIcon</span>,
    LogoutIcon: () => <span>Logout</span>,
    ProfileIcon: () => <span>Profile</span>,
    SettingsIcon: () => <span>Settings</span>
}));
jest.mock('../ThemeToggle', () => () => <button>ThemeToggle</button>);

describe('Header Component - Status Indicators', () => {
    const mockDispatch = jest.fn();

    beforeEach(() => {
        jest.useFakeTimers();
        useCurrentUser.mockReturnValue({
            currentUser: {
                username: 'testuser',
                profileImage: 'http://example.com/avatar.jpg'
            }
        });
        useDispatch.mockReturnValue(mockDispatch);
        useSelector.mockImplementation((selector) => {
            const state = {
                user: { notificationCount: 0 },
                posts: { posts: [] }
            };
            return selector(state);
        });
        mockDispatch.mockClear();
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.clearAllMocks();
    });

    test('renders user avatar with online status indicator initially', () => {
        render(
            <BrowserRouter>
                <Header />
            </BrowserRouter>
        );

        // Check avatar presence
        const avatarImage = screen.getByAltText('testuser');
        expect(avatarImage).toBeInTheDocument();

        // Check status indicator (green for online)
        const statusIndicator = screen.getByTitle('Stato: online');
        expect(statusIndicator).toBeInTheDocument();
        expect(statusIndicator).toHaveClass('bg-green-500');
    });

    test('updates status indicator to away after 10 seconds', () => {
        render(
            <BrowserRouter>
                <Header />
            </BrowserRouter>
        );

        // Fast-forward time by 10 seconds
        act(() => {
            jest.advanceTimersByTime(10000);
        });

        const statusIndicator = screen.getByTitle('Stato: away');
        expect(statusIndicator).toBeInTheDocument();
        expect(statusIndicator).toHaveClass('bg-yellow-500');
    });

    test('updates status indicator to offline after 20 seconds (10s online -> 10s away -> offline)', () => {
        render(
            <BrowserRouter>
                <Header />
            </BrowserRouter>
        );

        // Fast-forward time by 20 seconds
        act(() => {
            jest.advanceTimersByTime(20000);
        });

        const statusIndicator = screen.getByTitle('Stato: offline');
        expect(statusIndicator).toBeInTheDocument();
        expect(statusIndicator).toHaveClass('bg-gray-500');
    });

    test('dispatches incrementNotificationCount periodically', () => {
        render(
            <BrowserRouter>
                <Header />
            </BrowserRouter>
        );

        // Fast-forward time by 5 seconds (1 notification)
        act(() => {
            jest.advanceTimersByTime(5000);
        });

        expect(mockDispatch).toHaveBeenCalled();
    });
});
