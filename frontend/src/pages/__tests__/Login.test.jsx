import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useDispatch, useSelector } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import Login from '../Login';
import * as userSlice from '../../redux/userSlice';

// Mock react-redux hooks
jest.mock('react-redux', () => ({
    useDispatch: jest.fn(),
    useSelector: jest.fn(),
}));

// Mock actions
jest.mock('../../redux/userSlice', () => ({
    loginUser: jest.fn(),
    resetAuthStatus: jest.fn(),
}));

// Mock react-router-dom hooks
const mockedNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
    ...jest.requireActual('react-router-dom'),
    useNavigate: () => mockedNavigate,
    useLocation: () => ({ state: null }),
}));

describe('Login Page', () => {
    const mockDispatch = jest.fn();

    beforeEach(() => {
        useDispatch.mockReturnValue(mockDispatch);
        useSelector.mockReturnValue({
            currentUser: null,
            authStatus: 'idle',
            authError: null
        });
        mockedNavigate.mockClear();
        mockDispatch.mockClear();
    });

    const renderLogin = () => {
        return render(
            <BrowserRouter>
                <Login />
            </BrowserRouter>
        );
    };

    it('renders login form', () => {
        renderLogin();
        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });

    it('shows validation errors when submitting empty form', async () => {
        const user = userEvent.setup();
        renderLogin();
        
        const submitButton = screen.getByRole('button', { name: /sign in/i });
        await user.click(submitButton);

        expect(await screen.findByText(/email is required/i)).toBeInTheDocument();
        expect(await screen.findByText(/password is required/i)).toBeInTheDocument();
    });

    it('shows error message when authStatus is failed', () => {
        useSelector.mockReturnValue({
            currentUser: null,
            authStatus: 'failed',
            authError: { message: 'Invalid credentials' }
        });
        
        renderLogin();
        expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
    });

    it('dispatches loginUser action on valid submission', async () => {
        const user = userEvent.setup();
        renderLogin();
        
        await user.type(screen.getByLabelText(/email address/i), 'test@example.com');
        await user.type(screen.getByLabelText(/password/i), 'password123');
        
        const submitButton = screen.getByRole('button', { name: /sign in/i });
        await user.click(submitButton);

        await waitFor(() => {
            expect(mockDispatch).toHaveBeenCalled();
        });
    });
});
