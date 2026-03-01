import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import CreatePost from '../CreatePost';
import { createPost } from '../../../redux/postSlice';

// Mock redux actions
jest.mock('../../../redux/postSlice', () => ({
    createPost: Object.assign(
        jest.fn().mockReturnValue({ type: 'posts/createPost/fulfilled' }),
        {
            fulfilled: {
                match: (action) => action && action.type === 'posts/createPost/fulfilled'
            }
        }
    )
}));

// Simple mock store
const createMockStore = (state) => {
    return {
        getState: () => state,
        subscribe: () => jest.fn(),
        dispatch: jest.fn((action) => action),
    };
};

describe('CreatePost Component', () => {
    let store;
    
    beforeEach(() => {
        store = createMockStore({
            user: {
                currentUser: {
                    username: 'testuser',
                    profileImage: 'test.jpg'
                }
            },
            posts: {
                createStatus: 'idle'
            }
        });
        
        // Reset mocks
        jest.clearAllMocks();
        // Ensure createPost returns the success action by default for tests that expect it
        createPost.mockReturnValue({ type: 'posts/createPost/fulfilled' });
    });

    test('renders the "New thread" button with icons', () => {
        render(
            <Provider store={store}>
                <CreatePost />
            </Provider>
        );

        // Check button text
        expect(screen.getByText('New thread')).toBeInTheDocument();
        
        // Check icons labels
        expect(screen.getByText('Media')).toBeInTheDocument();
        expect(screen.getByText('Topic')).toBeInTheDocument();
        
        // Check accessibility
        const button = screen.getByLabelText('Create new thread');
        expect(button).toBeInTheDocument();
    });

    test('opens modal when clicking the button', () => {
        render(
            <Provider store={store}>
                <CreatePost />
            </Provider>
        );

        const button = screen.getByLabelText('Create new thread');
        fireEvent.click(button);

        // Check modal content
        expect(screen.getByText('Crea un post')).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/A cosa stai pensando/i)).toBeInTheDocument();
    });

    test('updates word count and validates limit', async () => {
        render(
            <Provider store={store}>
                <CreatePost />
            </Provider>
        );

        // Open modal
        fireEvent.click(screen.getByLabelText('Create new thread'));
        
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
            <Provider store={store}>
                <CreatePost />
            </Provider>
        );

        // Open modal
        fireEvent.click(screen.getByLabelText('Create new thread'));
        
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
            <Provider store={store}>
                <CreatePost />
            </Provider>
        );

        // Open modal
        const openButton = screen.getByLabelText('Create new thread');
        fireEvent.click(openButton);
        
        const textarea = screen.getByPlaceholderText(/A cosa stai pensando/i);
        const submitButton = screen.getByText('Pubblica');
        const select = screen.getByLabelText('Topic selector');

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
