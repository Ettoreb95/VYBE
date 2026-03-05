import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Header from '../Header';
import { useDispatch, useSelector } from 'react-redux';
import useCurrentUser from '../../../hooks/useCurrentUser';

// Mock hooks
jest.mock('../../../hooks/useCurrentUser');
jest.mock('react-redux', () => ({
    useDispatch: jest.fn(),
    useSelector: jest.fn(),
}));

const mockedNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
    ...jest.requireActual('react-router-dom'),
    useNavigate: () => mockedNavigate,
    useLocation: () => ({ pathname: '/', search: '' }),
}));

jest.mock('../../icons/VybeIcons', () => ({
    SearchIcon: () => <span data-testid="search-icon">SearchIcon</span>,
    NotificationsIcon: () => <span data-testid="notifications-icon">NotificationsIcon</span>,
    LogoutIcon: () => <span>Logout</span>,
    ProfileIcon: () => <span>Profile</span>,
    SettingsIcon: () => <span>Settings</span>
}));
jest.mock('../ThemeToggle', () => () => <button>ThemeToggle</button>);

describe('Header Search Navigation', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        useCurrentUser.mockReturnValue({ currentUser: { username: 'test' } });
        useDispatch.mockReturnValue(jest.fn());
        useSelector.mockImplementation((selector) => {
             // Basic state shape for selector(state) calls
             return selector({
                 user: { notificationCount: 0 },
                 posts: { posts: [] }
             });
        });
        mockedNavigate.mockClear();
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.clearAllMocks();
    });

    test('navigates to profile settings when "profilo" is selected', async () => {
        render(<BrowserRouter><Header /></BrowserRouter>);

        const input = screen.getByPlaceholderText(/cerca/i);
        
        // Type "profilo"
        fireEvent.change(input, { target: { value: 'profilo' } });
        
        // Advance timer for debounce (300ms)
        act(() => {
            jest.advanceTimersByTime(300);
        });

        // Check for suggestion
        const suggestion = await screen.findByText(/Vai a Profilo/i);
        expect(suggestion).toBeInTheDocument();

        // Click it
        // Note: The component uses onMouseDown to prevent focus loss
        fireEvent.mouseDown(suggestion);

        expect(mockedNavigate).toHaveBeenCalledWith('/settings?tab=profile');
    });

    test('navigates to privacy settings when "privacy" is typed and Enter is pressed', () => {
        render(<BrowserRouter><Header /></BrowserRouter>);

        const input = screen.getByPlaceholderText(/cerca/i);
        
        fireEvent.change(input, { target: { value: 'privacy' } });
        
        // Submit form
        fireEvent.submit(input.closest('form'));

        expect(mockedNavigate).toHaveBeenCalledWith('/settings?tab=privacy');
    });

    test('navigates to search results for non-navigation terms', () => {
        render(<BrowserRouter><Header /></BrowserRouter>);

        const input = screen.getByPlaceholderText(/cerca/i);
        
        fireEvent.change(input, { target: { value: 'javascript' } });
        
        fireEvent.submit(input.closest('form'));

        expect(mockedNavigate).toHaveBeenCalledWith('/search?q=javascript');
    });
});
