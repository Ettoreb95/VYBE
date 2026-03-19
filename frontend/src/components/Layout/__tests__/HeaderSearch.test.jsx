import React from 'react';
import { vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Header from '../Header';
import { useDispatch, useSelector } from 'react-redux';
import useCurrentUser from '../../../hooks/useCurrentUser';
import { LanguageProvider } from '../../../contexts/LanguageContext';

// Mock hooks
vi.mock('../../../hooks/useCurrentUser');
vi.mock('react-redux', () => ({
  useDispatch: vi.fn(),
  useSelector: vi.fn(),
}));

const mockedNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockedNavigate,
    useLocation: () => ({ pathname: '/', search: '' }),
  };
});

vi.mock('../../icons/VybeIcons', () => ({
  SearchIcon: () => <span data-testid="search-icon">SearchIcon</span>,
  NotificationsIcon: () => <span data-testid="notifications-icon">NotificationsIcon</span>,
  LogoutIcon: () => <span>Logout</span>,
  ProfileIcon: () => <span>Profile</span>,
  SettingsIcon: () => <span>Settings</span>,
}));
vi.mock('../ThemeToggle', () => ({ default: () => <button>ThemeToggle</button> }));

describe('Header Search Navigation', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useCurrentUser.mockReturnValue({ currentUser: { username: 'test' } });
    useDispatch.mockReturnValue(jest.fn());
    useSelector.mockImplementation((selector) => {
      // Basic state shape for selector(state) calls
      return selector({
        user: { notificationCount: 0 },
        posts: { posts: [] },
      });
    });
    mockedNavigate.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  test('navigates to profile settings when "profilo" is selected', async () => {
    render(
      <BrowserRouter>
        <LanguageProvider>
          <Header />
        </LanguageProvider>
      </BrowserRouter>,
    );

    const input = screen.getByPlaceholderText(/cerca/i);

    // Type "profilo"
    fireEvent.change(input, { target: { value: 'profilo' } });

    // Advance timer for debounce (300ms)
    act(() => {
      jest.advanceTimersByTime(300);
    });

    const suggestion = await screen.findByText(/Profilo/i);
    expect(suggestion).toBeInTheDocument();

    // Click it
    // Note: The component uses onMouseDown to prevent focus loss
    fireEvent.mouseDown(suggestion);

    expect(mockedNavigate).toHaveBeenCalledWith('/settings?tab=profile');
  });

  test('navigates to privacy settings when "privacy" is typed and Enter is pressed', () => {
    render(
      <BrowserRouter>
        <LanguageProvider>
          <Header />
        </LanguageProvider>
      </BrowserRouter>,
    );

    const input = screen.getByPlaceholderText(/cerca/i);

    fireEvent.change(input, { target: { value: 'privacy' } });

    // Submit form
    fireEvent.submit(input.closest('form'));

    expect(mockedNavigate).toHaveBeenCalledWith('/settings?tab=privacy');
  });

  test('navigates to search results for non-navigation terms', () => {
    render(
      <BrowserRouter>
        <LanguageProvider>
          <Header />
        </LanguageProvider>
      </BrowserRouter>,
    );

    const input = screen.getByPlaceholderText(/cerca/i);

    fireEvent.change(input, { target: { value: 'javascript' } });

    fireEvent.submit(input.closest('form'));

    expect(mockedNavigate).toHaveBeenCalledWith('/search?q=javascript');
  });
});
