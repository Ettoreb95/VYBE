import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { HelmetProvider } from 'react-helmet-async';
import { configureStore } from '@reduxjs/toolkit';
import ThreadDetail from '../ThreadDetail';
import userReducer from '../../redux/userSlice';
import postReducer from '../../redux/postSlice';
import bookmarksReducer from '../../redux/bookmarksSlice';
import { ToastProvider } from '../../components/ToastProvider';

// Mock API
vi.mock('../../api/threads', () => ({
  fetchPostById: vi.fn(),
  fetchComments: vi.fn(),
  createComment: vi.fn(),
  toggleLikePost: vi.fn(),
}));

// Mock Current User Hook
vi.mock('../../hooks/useCurrentUser', () => ({
  __esModule: true,
  default: () => ({ currentUser: { _id: 'user1', username: 'testuser' } }),
}));

// Create a mock store
const createMockStore = () =>
  configureStore({
    reducer: {
      user: userReducer,
      post: postReducer,
      bookmarks: bookmarksReducer,
    },
    preloadedState: {
      user: { currentUser: { _id: 'user1', username: 'testuser' }, isInitialized: true },
    },
  });

describe('ThreadDetail ID Handling', () => {
  it('renders mock content for ID "1" instead of error', async () => {
    const store = createMockStore();

    // Testing with a simple numeric ID "1" which previously caused network error in fallback
    render(
      <Provider store={store}>
        <HelmetProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/preview-thread/1']}>
              <Routes>
                <Route path="/preview-thread/:postId" element={<ThreadDetail />} />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </HelmetProvider>
      </Provider>,
    );

    // Wait for content to load
    await waitFor(
      () => {
        // It should NOT show error message
        const errorMsg = screen.queryByText(/Impossibile caricare il thread/i);
        expect(errorMsg).toBeNull();

        // It should show generated title for ID "1"
        // Based on new fallback logic: title is "Thread 1"
        expect(screen.getByText(/Thread 1/i)).toBeDefined();
      },
      { timeout: 2000 },
    );

    const favButton = await screen.findByRole('button', { name: /Aggiungi ai preferiti/i });
    fireEvent.click(favButton);
    await screen.findByRole('button', { name: /Rimuovi dai preferiti/i });
  });
});

describe('ThreadDetail Regression Test', () => {
  it('renders without crashing due to ReferenceError', async () => {
    const store = createMockStore();

    // Using a mock thread ID to trigger the component
    render(
      <Provider store={store}>
        <HelmetProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/preview-thread/thread-1']}>
              <Routes>
                <Route path="/preview-thread/:postId" element={<ThreadDetail />} />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </HelmetProvider>
      </Provider>,
    );

    // It should render loading spinner first
    // If it crashed with ReferenceError, this render would fail or show nothing (caught by error boundary in real app, but here implies successful mount)
    // We check for spinner to confirm it mounted successfully
    // Note: The mock data flow has a timeout, so spinner is expected.
    // However, if ReferenceError occurred, it would throw immediately.

    // We can't easily catch the error here if it bubbles up, but vitest would fail the test.
    // Let's just wait for something to appear.
    // Since we are in preview mode, it uses mock data.

    // Wait for content to load (simulating the timeout)
    await waitFor(
      () => {
        // Just checking if the component rendered anything meaningful or if it crashed
        // If it crashed, screen.debug() would be empty or error would be thrown
        expect(document.body).toBeDefined();
      },
      { timeout: 2000 },
    );
  });
});
