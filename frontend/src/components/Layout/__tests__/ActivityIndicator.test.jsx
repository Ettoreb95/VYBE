import React from 'react';
import { vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import ActivityIndicator from '../ActivityIndicator';
import { LanguageProvider } from '../../../contexts/LanguageContext';
import '@testing-library/jest-dom';

describe('ActivityIndicator Component', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = false;
    globalThis.__VYBE_TEST_I18N__ = {
      resources: {
        it: {
          activityIndicator: {
            dnd: 'Non disturbare: scrittura nuovo thread in corso',
            active: 'Attività rilevata',
            idle: 'Inattivo',
          },
        },
        en: {
          activityIndicator: {
            dnd: 'Do Not Disturb: composing a new thread',
            active: 'Activity detected',
            idle: 'Idle',
          },
        },
      },
    };
    document.cookie = 'vybe_lang=it; Path=/';
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
    vi.useFakeTimers();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => cb());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    delete window.setActivityIndicatorState;
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    delete globalThis.__VYBE_TEST_I18N__;
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
  });

  test('renders with default idle state (gray)', () => {
    render(
      <LanguageProvider>
        <ActivityIndicator />
      </LanguageProvider>,
    );
    const indicator = screen.getByRole('status');
    expect(indicator).toHaveClass('bg-gray-400');
    expect(indicator).toHaveAttribute('aria-label', 'Inattivo');
  });

  test('changes to green on activity (mousemove)', () => {
    render(
      <LanguageProvider>
        <ActivityIndicator />
      </LanguageProvider>,
    );
    const indicator = screen.getByRole('status');

    act(() => {
      fireEvent.mouseMove(window);
    });

    expect(indicator).toHaveClass('bg-green-500');
    expect(indicator).toHaveAttribute('aria-label', 'Attività rilevata');
  });

  test('reverts to idle after inactivity', () => {
    render(
      <LanguageProvider>
        <ActivityIndicator />
      </LanguageProvider>,
    );
    const indicator = screen.getByRole('status');

    // Trigger activity
    act(() => {
      fireEvent.mouseMove(window);
    });
    expect(indicator).toHaveClass('bg-green-500');

    // Fast forward time (2s + buffer)
    act(() => {
      vi.advanceTimersByTime(2500);
    });

    expect(indicator).toHaveClass('bg-gray-400');
  });

  test('throttles activity events', () => {
    render(
      <LanguageProvider>
        <ActivityIndicator />
      </LanguageProvider>,
    );

    // Spy on setState or check internal logic via behavior?
    // Since we can't easily spy on internal state, we rely on the behavior.
    // We can check if idle timer is reset properly.

    // Trigger activity
    act(() => {
      fireEvent.mouseMove(window);
    });

    // Advance 100ms (less than throttle 300ms)
    act(() => {
      vi.advanceTimersByTime(100);
      fireEvent.mouseMove(window); // Should be ignored by throttle logic
    });

    // Advance 2s from start. If the second event was processed,
    // it would have reset the timer, extending the active state.
    // If ignored, the timer from the first event (t=0) expires at t=2000.
    // We are at t=100. Need to advance to t=2001.

    act(() => {
      vi.advanceTimersByTime(1901); // Total 2001ms
    });

    // The second event at t=100 was ignored?
    // Wait, if ignored, the timer set at t=0 fires at t=2000.
    // If processed, the timer set at t=100 fires at t=2100.
    // We are at t=2001.
    // If ignored -> Idle.
    // If processed -> Active.

    // With throttle:
    // t=0: Processed. Timer -> 2000. LastRun = 0.
    // t=100: Ignored (100 < 300). Timer still 2000.
    // t=2001: Timer fired. Status -> Idle.

    const indicator = screen.getByRole('status');
    expect(indicator).toHaveClass('bg-gray-400');
  });

  test('manual state setting (DND) overrides activity', () => {
    render(
      <LanguageProvider>
        <ActivityIndicator />
      </LanguageProvider>,
    );
    const indicator = screen.getByRole('status');

    // Set DND manually
    act(() => {
      window.setActivityIndicatorState('dnd');
    });

    expect(indicator).toHaveClass('bg-yellow-400');
    expect(indicator).toHaveAttribute(
      'aria-label',
      'Non disturbare: scrittura nuovo thread in corso',
    );

    // Activity should NOT change it back to green
    act(() => {
      fireEvent.mouseMove(window);
    });

    expect(indicator).toHaveClass('bg-yellow-400');
  });

  test('manual state setting (active) works', () => {
    render(
      <LanguageProvider>
        <ActivityIndicator />
      </LanguageProvider>,
    );
    const indicator = screen.getByRole('status');

    act(() => {
      window.setActivityIndicatorState('active');
    });

    expect(indicator).toHaveClass('bg-green-500');
  });
});
