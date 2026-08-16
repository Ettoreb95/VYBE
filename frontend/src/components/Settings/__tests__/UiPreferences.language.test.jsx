import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const setLanguageMock = vi.hoisted(() => vi.fn());
const applyAccentColorMock = vi.hoisted(() => vi.fn());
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
  applyAccentColor: applyAccentColorMock,
  normalizeHexColor: (v) => v,
  relativeLuminance: (hex) => {
    const h = String(hex || '').toLowerCase();
    if (h === '#000000') return 0;
    if (h === '#ffffff') return 1;
    return 0.5;
  },
  contrastRatio: (l1, l2) => {
    const a = Math.max(Number(l1) || 0, Number(l2) || 0);
    const b = Math.min(Number(l1) || 0, Number(l2) || 0);
    return (a + 0.05) / (b + 0.05);
  },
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
    applyAccentColorMock.mockClear();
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

  it('includes the avatar brown (#8b5a3c) among selectable accent colors and can be selected', () => {
    render(<UiPreferences />);

    const group = screen.getByRole('radiogroup', { name: 'uiPreferences.accentColor' });
    const swatch = screen.getByRole('radio', { name: '#8b5a3c' });
    expect(group).toContainElement(swatch);

    fireEvent.click(swatch);
    vi.advanceTimersByTime(300);

    expect(applyAccentColorMock).toHaveBeenCalledWith('#8b5a3c');
    expect(updateUserSettingsMock).toHaveBeenCalledWith({ uiPrefs: { accentColor: '#8b5a3c' } });
    expect(dispatchMock).toHaveBeenCalledWith({
      type: 'test/updateUserSettings',
      payload: { uiPrefs: { accentColor: '#8b5a3c' } },
    });
  });

  it('renders the custom color button as multicolor and keeps optimal contrast for the plus icon', () => {
    stableState.user.currentUser.uiPrefs.accentColor = '#000000';
    render(<UiPreferences />);

    const btn = screen.getByTestId('ui-custom-accent-button');
    expect(btn.style.backgroundImage).toContain('conic-gradient');

    const icon = btn.querySelector('svg');
    expect(icon).toBeTruthy();
    const c = icon.style.color.replace(/\s+/g, '').toLowerCase();
    expect(['#ffffff', 'rgb(255,255,255)']).toContain(c);
  });
});
