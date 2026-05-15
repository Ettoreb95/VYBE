import React from 'react';
import { vi } from 'vitest';
import { render } from '@testing-library/react';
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

  test('renders nothing', () => {
    useTheme.mockReturnValue({
      theme: 'light',
      toggleTheme: mockToggleTheme,
    });

    const { container } = render(<ThemeToggle />);
    expect(container).toBeTruthy();
    expect(container.firstChild).toBeNull();
  });

  test('does not call toggleTheme', () => {
    useTheme.mockReturnValue({
      theme: 'light',
      toggleTheme: mockToggleTheme,
    });

    render(<ThemeToggle />);
    expect(mockToggleTheme).toHaveBeenCalledTimes(0);
  });
});
