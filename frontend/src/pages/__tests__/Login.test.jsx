import React from 'react';
import { vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useDispatch, useSelector } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import Login from '../Login';
import { LanguageProvider } from '../../contexts/LanguageContext';

// Mock react-redux hooks
vi.mock('react-redux', () => ({
  useDispatch: vi.fn(),
  useSelector: vi.fn(),
}));

// Mock actions
vi.mock('../../redux/userSlice', () => ({
  loginUser: vi.fn(),
  resetAuthStatus: vi.fn(),
}));

// Mock react-router-dom hooks
const mockedNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockedNavigate,
    useLocation: () => ({ state: null }),
  };
});

describe('Login Page', () => {
  const mockDispatch = vi.fn();

  beforeEach(() => {
    useDispatch.mockReturnValue(mockDispatch);
    useSelector.mockReturnValue({
      currentUser: null,
      authStatus: 'idle',
      authError: null,
    });
    mockedNavigate.mockClear();
    mockDispatch.mockClear();
  });

  const renderLogin = () => {
    return render(
      <BrowserRouter>
        <LanguageProvider>
          <Login />
        </LanguageProvider>
      </BrowserRouter>,
    );
  };

  it('renders login form', () => {
    renderLogin();
    expect(screen.getByLabelText(/^email$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /accedi/i })).toBeInTheDocument();
  });

  it('shows validation errors when submitting empty form', async () => {
    const user = userEvent.setup();
    renderLogin();

    const submitButton = screen.getByRole('button', { name: /accedi/i });
    await user.click(submitButton);

    const requiredErrors = await screen.findAllByText(/campo obbligatorio/i);
    expect(requiredErrors.length).toBeGreaterThanOrEqual(1);
  });

  it('shows error message when authStatus is failed', () => {
    useSelector.mockReturnValue({
      currentUser: null,
      authStatus: 'failed',
      authError: { message: 'Invalid credentials' },
    });

    renderLogin();
    expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
  });

  it('dispatches loginUser action on valid submission', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText(/^email$/i), 'test@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');

    const submitButton = screen.getByRole('button', { name: /accedi/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockDispatch).toHaveBeenCalled();
    });
  });
});
