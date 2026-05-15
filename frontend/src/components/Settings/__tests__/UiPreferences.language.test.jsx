import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const setLanguageMock = vi.hoisted(() => vi.fn());
const updateUserSettingsMock = vi.hoisted(() =>
  vi.fn((payload) => ({
    type: 'test/updateUserSettings',
    payload,
  })),
);
const dispatchMock = vi.hoisted(() => vi.fn());
const stableState = vi.hoisted(() => ({
  user: {
    currentUser: {
      uiPrefs: {
        darkMode: 'System',
        vibration: false,
        linkPreview: true,
        reduceMotion: false,
        density: 'comfortable',
        feedLayout: 'card',
        fontSize: 'medium',
        accentColor: '#6366f1',
        language: 'it',
      },
    },
    settingsUpdateStatus: 'idle',
  },
}));

vi.mock('../../../contexts/LanguageContext', () => ({
  useLanguage: () => ({
    t: (key) => key,
    language: 'it',
    setLanguage: setLanguageMock,
    supportedLanguages: [
      { code: 'it', label: '🇮🇹 Italiano' },
      { code: 'en', label: '🇬🇧 English' },
      { code: 'ar', label: '🇸🇦 العربية' },
    ],
    isRTL: false,
    loading: false,
  }),
}));

vi.mock('../../../hooks/useTheme', () => ({
  default: () => ({ setTheme: () => {} }),
}));

vi.mock('../../../utils/fontSize', () => ({
  applyFontSize: () => {},
}));

vi.mock('../../../utils/accentColor', () => ({
  applyAccentColor: () => {},
  normalizeHexColor: (v) => v,
}));

vi.mock('../../../utils/reduceMotion', () => ({
  applyReduceMotion: () => {},
}));

vi.mock('../../../utils/density', () => ({
  applyDensity: () => {},
  normalizeDensity: (v) => v,
}));

vi.mock('../../../utils/feedLayout', () => ({
  applyFeedLayout: () => {},
  normalizeFeedLayout: (v) => v,
}));

vi.mock('../../../redux/userSlice', () => ({
  updateUserSettings: updateUserSettingsMock,
  resetSettingsUpdateStatus: () => ({ type: 'test/resetSettingsUpdateStatus' }),
}));

vi.mock('react-redux', () => ({
  useDispatch: () => dispatchMock,
  useSelector: (selector) => selector(stableState),
}));

import UiPreferences from '../UiPreferences';

describe('UiPreferences language select', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    dispatchMock.mockClear();
    setLanguageMock.mockClear();
    updateUserSettingsMock.mockClear();
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
    window.requestAnimationFrame = (cb) => window.setTimeout(cb, 0);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });

  it('change select → setLanguage + updateUserSettings', () => {
    render(<UiPreferences />);

    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'ar' } });

    vi.runOnlyPendingTimers();
    vi.useRealTimers();

    expect(setLanguageMock).toHaveBeenCalledWith('ar');
    expect(updateUserSettingsMock).toHaveBeenCalledWith({ uiPrefs: { language: 'ar' } });
    expect(dispatchMock).toHaveBeenCalledWith({
      type: 'test/updateUserSettings',
      payload: { uiPrefs: { language: 'ar' } },
    });
  });
});
