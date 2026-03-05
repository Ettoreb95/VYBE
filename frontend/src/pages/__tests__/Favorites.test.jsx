import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Favorites from '../Favorites';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { BrowserRouter, useLocation } from 'react-router-dom';
import * as favoritesApi from '../../api/favoritesApi';
import * as userSlice from '../../redux/userSlice';
import { ToastProvider } from '../../components/ToastProvider';

// Mock dependencies
jest.mock('../../api/favoritesApi');
jest.mock('react-router-dom', () => ({
    ...jest.requireActual('react-router-dom'),
    useNavigate: () => jest.fn(),
    useLocation: jest.fn(),
}));

// Mock userSlice actions
jest.mock('../../redux/userSlice', () => ({
    removePostFromFavorites: jest.fn(),
}));

// Mock Data
const mockFavorites = [
    {
        _id: 'fav1',
        post: {
            _id: 'p1',
            content: 'Come ottimizzare le query MongoDB',
            author: { username: 'dev_guru', profileImage: null },
            topic: 'Tech',
            likesCount: 10,
            commentsCount: 2,
            createdAt: new Date().toISOString()
        },
        savedAt: new Date().toISOString()
    },
    {
        _id: 'fav2',
        post: {
            _id: 'p2',
            content: 'Strategie di recupero mentale',
            author: { username: 'coach_life', profileImage: null },
            topic: 'Wellness',
            likesCount: 5,
            commentsCount: 1,
            createdAt: new Date().toISOString()
        },
        savedAt: new Date().toISOString()
    }
];

// Helper to setup store
const createMockStore = () => configureStore({
    reducer: {
        user: (state = { currentUser: { _id: 'u1', username: 'tester', favorites: [] } }, action) => state,
    }
});

describe('Favorites Page', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        // Setup default mock return
        favoritesApi.getFavorites.mockResolvedValue(mockFavorites);
        // Setup default location
        useLocation.mockReturnValue({ pathname: '/favorites', search: '' });
        // Setup remove action mock
        userSlice.removePostFromFavorites.mockReturnValue({ type: 'user/removePostFromFavorites', payload: 'p1' });
    });

    const renderWithProviders = (ui) => {
        return render(
            <Provider store={createMockStore()}>
                <ToastProvider>
                    <BrowserRouter>
                        {ui}
                    </BrowserRouter>
                </ToastProvider>
            </Provider>
        );
    };

    test('renders loading state initially', () => {
        // Delay resolution to catch loading state
        favoritesApi.getFavorites.mockImplementation(() => new Promise(() => {}));
        
        const { container } = renderWithProviders(<Favorites />);
        expect(container.querySelector('.animate-spin')).toBeInTheDocument();
    });

    test('renders favorites list after loading', async () => {
        renderWithProviders(<Favorites />);

        await waitFor(() => {
            expect(screen.getByText('Come ottimizzare le query MongoDB')).toBeInTheDocument();
            expect(screen.getByText('Strategie di recupero mentale')).toBeInTheDocument();
        });
        
        expect(screen.getByText(/2 thread salvati/i)).toBeInTheDocument();
    });

    test('filters list based on URL search param', async () => {
        useLocation.mockReturnValue({ pathname: '/favorites', search: '?q=Tech' });
        
        renderWithProviders(<Favorites />);

        await waitFor(() => {
            expect(screen.getByText('Come ottimizzare le query MongoDB')).toBeInTheDocument();
        });

        expect(screen.queryByText('Strategie di recupero mentale')).not.toBeInTheDocument();
    });

    test('shows empty state when filter returns no results', async () => {
        useLocation.mockReturnValue({ pathname: '/favorites', search: '?q=NonEsiste' });
        
        renderWithProviders(<Favorites />);

        await waitFor(() => {
            expect(screen.getByText(/Nessun risultato trovato/i)).toBeInTheDocument();
            expect(screen.getByText(/Reset filtri/i)).toBeInTheDocument();
        });
    });

    test('handles API error gracefully', async () => {
        favoritesApi.getFavorites.mockRejectedValue(new Error('API Error'));
        
        // Suppress console.error for this test
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        
        renderWithProviders(<Favorites />);

        await waitFor(() => {
            expect(screen.getByText(/Impossibile caricare i preferiti/i)).toBeInTheDocument();
        });
        
        consoleSpy.mockRestore();
    });
});
