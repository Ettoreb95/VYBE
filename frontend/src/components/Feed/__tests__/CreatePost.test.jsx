import React from 'react';
import { vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import CreatePost from '../CreatePost';
import { createPost } from '../../../redux/postSlice';
import { LanguageProvider } from '../../../contexts/LanguageContext';

// Mock redux actions
vi.mock('../../../redux/postSlice', () => ({
  createPost: Object.assign(vi.fn().mockReturnValue({ type: 'posts/createPost/fulfilled' }), {
    fulfilled: {
      match: (action) => action && action.type === 'posts/createPost/fulfilled',
    },
  }),
}));

// Simple mock store
const createMockStore = (state) => {
  return {
    getState: () => state,
    subscribe: () => vi.fn(),
    dispatch: vi.fn((action) => action),
  };
};

describe('CreatePost Component', () => {
  let store;

  beforeEach(() => {
    store = createMockStore({
      user: {
        currentUser: {
          username: 'testuser',
          profileImage: 'test.jpg',
        },
      },
      posts: {
        createStatus: 'idle',
      },
    });

    // Reset mocks
    vi.clearAllMocks();
    // Ensure createPost returns the success action by default for tests that expect it
    createPost.mockReturnValue({ type: 'posts/createPost/fulfilled' });
  });

  test('renders the "New thread" button with icons', () => {
    render(
      <MemoryRouter>
        <Provider store={store}>
          <LanguageProvider>
            <CreatePost />
          </LanguageProvider>
        </Provider>
      </MemoryRouter>,
    );

    // Check button text
    expect(screen.getByText('Nuovo thread')).toBeInTheDocument();

    // Check supporting trigger copy
    expect(screen.getByText('Nuovo Thread')).toBeInTheDocument();
    expect(
      screen.getByText('Condividi un pensiero, una fonte o una direzione.'),
    ).toBeInTheDocument();

    // Check accessibility
    const button = screen.getByRole('button', { name: /crea post/i });
    expect(button).toBeInTheDocument();
  });

  test('opens modal when clicking the button', () => {
    render(
      <MemoryRouter>
        <Provider store={store}>
          <LanguageProvider>
            <CreatePost />
          </LanguageProvider>
        </Provider>
      </MemoryRouter>,
    );

    const button = screen.getByRole('button', { name: /crea post/i });
    fireEvent.click(button);

    // Check modal content
    expect(screen.getByText('Crea Post')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/A cosa stai pensando/i)).toBeInTheDocument();
  });

  test('opens modal when clicking inner trigger text', () => {
    render(
      <MemoryRouter>
        <Provider store={store}>
          <LanguageProvider>
            <CreatePost />
          </LanguageProvider>
        </Provider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText('Nuovo thread'));

    expect(screen.getByText('Crea Post')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/A cosa stai pensando/i)).toBeInTheDocument();
  });

  test('updates word count and validates limit', async () => {
    render(
      <MemoryRouter>
        <Provider store={store}>
          <LanguageProvider>
            <CreatePost />
          </LanguageProvider>
        </Provider>
      </MemoryRouter>,
    );

    // Open modal
    fireEvent.click(screen.getByRole('button', { name: /crea post/i }));

    const textarea = screen.getByPlaceholderText(/A cosa stai pensando/i);
    const submitButton = screen.getByText('Pubblica');

    // Initial state
    expect(screen.getByText('0/50 parole')).toBeInTheDocument();
    expect(submitButton).toBeDisabled();

    // Type valid content (under 50 words)
    fireEvent.change(textarea, { target: { value: 'This is a test post.' } });
    expect(screen.getByText('5/50 parole')).toBeInTheDocument();
    expect(submitButton).not.toBeDisabled();

    // Type invalid content (over 50 words)
    const longText = new Array(51).fill('word').join(' ');
    fireEvent.change(textarea, { target: { value: longText } });

    expect(screen.getByText('51/50 parole')).toBeInTheDocument();
    // Check error styling class
    expect(screen.getByText('51/50 parole')).toHaveClass('text-[var(--error)]');
    expect(submitButton).toBeDisabled();
  });

  test('submits valid content', async () => {
    render(
      <MemoryRouter>
        <Provider store={store}>
          <LanguageProvider>
            <CreatePost />
          </LanguageProvider>
        </Provider>
      </MemoryRouter>,
    );

    // Open modal
    fireEvent.click(screen.getByRole('button', { name: /crea post/i }));

    const textarea = screen.getByPlaceholderText(/A cosa stai pensando/i);
    fireEvent.change(textarea, { target: { value: 'Valid content' } });

    const submitButton = screen.getByText('Pubblica');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(store.dispatch).toHaveBeenCalled();
      expect(createPost).toHaveBeenCalled();
    });
  });

  test('removes word limit and expands UI when "Thread" topic is selected', () => {
    render(
      <MemoryRouter>
        <Provider store={store}>
          <LanguageProvider>
            <CreatePost />
          </LanguageProvider>
        </Provider>
      </MemoryRouter>,
    );

    // Open modal
    const openButton = screen.getByRole('button', { name: /crea post/i });
    fireEvent.click(openButton);

    const textarea = screen.getByPlaceholderText(/A cosa stai pensando/i);
    const submitButton = screen.getByText('Pubblica');
    const select = screen.getByLabelText(/cambia tipo topic/i);

    // Check initial state (limit applies)
    // Add content > 50 words
    const longText = new Array(51).fill('word').join(' ');
    fireEvent.change(textarea, { target: { value: longText } });

    // Should be disabled
    expect(submitButton).toBeDisabled();
    // Counter should show error
    expect(screen.getByText('51/50 parole')).toHaveClass('text-[var(--error)]');

    // Select "Thread" topic
    fireEvent.change(select, { target: { value: 'thread' } });

    // Check state after selection (limit removed)
    expect(screen.getByText('Nessun limite di parole')).toBeInTheDocument();
    expect(submitButton).not.toBeDisabled();

    // Check UI expansion classes
    expect(textarea.className).toContain('min-h-[400px]');

    // Switch back to "General"
    fireEvent.change(select, { target: { value: 'general' } });

    // Check state restored
    expect(screen.getByText('51/50 parole')).toBeInTheDocument();
    expect(submitButton).toBeDisabled();
    expect(textarea.className).toContain('min-h-[120px]');
  });
});
