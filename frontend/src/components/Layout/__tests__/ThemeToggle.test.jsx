import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ThemeToggle from '../ThemeToggle';
import useTheme from '../../../hooks/useTheme';
import '@testing-library/jest-dom';

// Mock hook
jest.mock('../../../hooks/useTheme');

describe('ThemeToggle Component', () => {
    const mockToggleTheme = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('renders correctly in light mode (shows Sun icon)', () => {
        useTheme.mockReturnValue({
            theme: 'light',
            toggleTheme: mockToggleTheme
        });

        render(<ThemeToggle />);

        const button = screen.getByRole('button');
        expect(button).toHaveAttribute('aria-label', 'Switch to dark mode');
        
        // Sun icon should be visible (opacity-100)
        const sunIcon = screen.getByTestId('sun-icon');
        expect(sunIcon).toHaveClass('opacity-100');
        expect(sunIcon).not.toHaveClass('opacity-0');

        // Moon icon should be hidden (opacity-0)
        const moonIcon = screen.getByTestId('moon-icon');
        expect(moonIcon).toHaveClass('opacity-0');
        expect(moonIcon).not.toHaveClass('opacity-100');
    });

    test('renders correctly in dark mode (shows Moon icon)', () => {
        useTheme.mockReturnValue({
            theme: 'dark',
            toggleTheme: mockToggleTheme
        });

        render(<ThemeToggle />);
        
        const button = screen.getByRole('button');
        expect(button).toHaveAttribute('aria-label', 'Switch to light mode');

        // Moon icon should be visible (opacity-100)
        const moonIcon = screen.getByTestId('moon-icon');
        expect(moonIcon).toHaveClass('opacity-100');
        expect(moonIcon).not.toHaveClass('opacity-0');

        // Sun icon should be hidden (opacity-0)
        const sunIcon = screen.getByTestId('sun-icon');
        expect(sunIcon).toHaveClass('opacity-0');
        expect(sunIcon).not.toHaveClass('opacity-100');
    });

    test('calls toggleTheme on click', () => {
        useTheme.mockReturnValue({
            theme: 'light',
            toggleTheme: mockToggleTheme
        });

        render(<ThemeToggle />);
        
        const button = screen.getByRole('button');
        fireEvent.click(button);
        
        expect(mockToggleTheme).toHaveBeenCalledTimes(1);
    });
});
