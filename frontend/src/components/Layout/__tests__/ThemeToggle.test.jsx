import React from 'react';
import { vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ThemeToggle from '../ThemeToggle';
import useTheme from '../../../hooks/useTheme';
import '@testing-library/jest-dom';

// Mock hook
vi.mock('../../../hooks/useTheme');

describe('ThemeToggle Component', () => {
  const mockToggleTheme = vi.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders a toggle button', () => {
    useTheme.mockReturnValue({
      theme: 'light',
      toggleTheme: mockToggleTheme,
    });

    render(<ThemeToggle />);
    expect(screen.getByRole('button', { name: 'Attiva tema scuro' })).toBeInTheDocument();
  });

  test('calls toggleTheme on click', () => {
    useTheme.mockReturnValue({
      theme: 'light',
      toggleTheme: mockToggleTheme,
    });

    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole('button', { name: 'Attiva tema scuro' }));
    expect(mockToggleTheme).toHaveBeenCalledTimes(1);
  });
});
