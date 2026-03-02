import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Header from '../Header';
import useCurrentUser from '../../../hooks/useCurrentUser';
import '@testing-library/jest-dom';

// Mock hooks
jest.mock('../../../hooks/useCurrentUser');
jest.mock('../../icons/VybeIcons', () => ({
    SearchIcon: () => <span data-testid="search-icon">SearchIcon</span>,
    NotificationsIcon: () => <span data-testid="notifications-icon">NotificationsIcon</span>
}));
jest.mock('../ThemeToggle', () => () => <button>ThemeToggle</button>);

describe('Header Component - Status Indicators', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        useCurrentUser.mockReturnValue({
            currentUser: {
                username: 'testuser',
                profileImage: 'http://example.com/avatar.jpg'
            }
        });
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

    test('renders notification badge when count > 0', () => {
        render(
            <BrowserRouter>
                <Header />
            </BrowserRouter>
        );

        // Initially no badge (count 0) or hidden
        const badgeHidden = screen.queryByText('1');
        expect(badgeHidden).not.toBeInTheDocument(); // Or check for hidden class

        // Fast-forward time by 5 seconds (1 notification)
        act(() => {
            jest.advanceTimersByTime(5000);
        });

        const badge = screen.getByText('1');
        expect(badge).toBeInTheDocument();
        expect(badge).toHaveClass('bg-red-500');
        expect(badge).toHaveClass('scale-100');
    });

    test('updates notification count over time', () => {
        render(
            <BrowserRouter>
                <Header />
            </BrowserRouter>
        );

        // Fast-forward time by 15 seconds (3 notifications)
        act(() => {
            jest.advanceTimersByTime(15000);
        });

        const badge = screen.getByText('3');
        expect(badge).toBeInTheDocument();
    });

    test('notification badge is accessible (aria-label updates)', () => {
        render(
            <BrowserRouter>
                <Header />
            </BrowserRouter>
        );

        const notificationsLink = screen.getByLabelText(/Notifiche/i);
        expect(notificationsLink).toBeInTheDocument();

        // Advance time to generate notifications
        act(() => {
            jest.advanceTimersByTime(5000);
        });

        // Check if aria-label updated
        expect(notificationsLink).toHaveAttribute('aria-label', expect.stringContaining('1 non lette'));
    });
});
