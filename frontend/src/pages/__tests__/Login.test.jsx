import React from 'react';
import { vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useDispatch, useSelector } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import Login from '../Login';
import { LanguageProvider } from '../../contexts/LanguageContext';
import * as authApi from '../../api/authApi';
import { setCurrentUser } from '../../redux/userSlice';

// Mock react-redux hooks
vi.mock('react-redux', () => ({
  useDispatch: vi.fn(),
  useSelector: vi.fn(),
}));

// Mock actions usate da LoginPage
vi.mock('../../redux/userSlice', () => ({
  setCurrentUser: vi.fn((payload) => ({ type: 'user/setCurrentUser', payload })),
  resetAuthStatus: vi.fn(() => ({ type: 'user/resetAuthStatus' })),
}));

// Mock del livello API: LoginPage chiama direttamente authApi.login
vi.mock('../../api/authApi', () => ({
  login: vi.fn(),
  getCurrentUser: vi.fn(),
  verifyLoginOtp: vi.fn(),
  confirmLogin2FA: vi.fn(),
  resendLoginOtp: vi.fn(),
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
    localStorage.clear();
    useDispatch.mockReturnValue(mockDispatch);
    useSelector.mockReturnValue({
      currentUser: null,
      authStatus: 'idle',
      authError: null,
    });
    mockedNavigate.mockClear();
    mockDispatch.mockClear();
    setCurrentUser.mockClear();
    authApi.login.mockReset();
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

  const submitWithCredentials = async (user, email, password) => {
    await user.type(screen.getByLabelText(/^email$/i), email);
    await user.type(screen.getByLabelText(/^password$/i), password);
    await user.click(screen.getByRole('button', { name: /accedi/i }));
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
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('shows the backend error message when login fails', async () => {
    authApi.login.mockRejectedValue({
      response: { data: { message: 'Credenziali non valide' } },
    });

    const user = userEvent.setup();
    renderLogin();
    await submitWithCredentials(user, 'test@example.com', 'wrongpassword');

    expect(await screen.findByText('Credenziali non valide')).toBeInTheDocument();
    expect(setCurrentUser).not.toHaveBeenCalled();
  });

  it('calls the auth API and dispatches setCurrentUser on valid submission', async () => {
    authApi.login.mockResolvedValue({ user: { _id: 'u1', username: 'TestUser' } });

    const user = userEvent.setup();
    renderLogin();
    await submitWithCredentials(user, 'test@example.com', 'password123');

    await waitFor(() => {
      expect(authApi.login).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        rememberMe: false,
      });
    });
    expect(setCurrentUser).toHaveBeenCalledWith({ _id: 'u1', username: 'TestUser' });
  });

  it('fills the local test account from the dev helper button', async () => {
    const user = userEvent.setup();
    renderLogin();

    const fillButton = screen.getByRole('button', { name: /credenziali di test/i });
    await user.click(fillButton);

    expect(screen.getByLabelText(/^email$/i)).toHaveValue('test@vybe.com');
    expect(screen.getByLabelText(/^password$/i)).toHaveValue('Password123!');
    expect(authApi.login).not.toHaveBeenCalled();
  });
});
