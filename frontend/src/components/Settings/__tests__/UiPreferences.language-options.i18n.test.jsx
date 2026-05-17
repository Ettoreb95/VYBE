import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import UiPreferences from '../UiPreferences';
import { LanguageProvider } from '../../../contexts/LanguageContext';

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

vi.mock('../../../hooks/useTheme', () => ({
  default: () => ({ setTheme: () => {} }),
}));

vi.mock('../../../utils/fontSize', () => ({
  applyFontSize: () => {},
}));

vi.mock('../../../utils/accentColor', () => ({
  applyAccentColor: () => {},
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

describe('UiPreferences language select i18n labels', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = false;
    globalThis.__VYBE_TEST_I18N__ = {
      resources: {
        en: {
          language: {
            names: {
              it: 'Italian',
              en: 'English',
              de: 'German',
              fr: 'French',
              es: 'Spanish',
              'pt-BR': 'Portuguese (Brazil)',
              ru: 'Russian',
              tr: 'Turkish',
              ja: 'Japanese',
              ar: 'Arabic',
              'zh-CN': 'Chinese (Simplified)',
            },
          },
        },
        it: {
          language: {
            names: {
              it: 'Italiano',
              en: 'Inglese',
              de: 'Tedesco',
              fr: 'Francese',
              es: 'Spagnolo',
              'pt-BR': 'Portoghese (Brasile)',
              ru: 'Russo',
              tr: 'Turco',
              ja: 'Giapponese',
              ar: 'Arabo',
              'zh-CN': 'Cinese (semplificato)',
            },
          },
        },
        fr: {
          language: {
            names: {
              it: 'Italien',
              en: 'Anglais',
              de: 'Allemand',
              fr: 'Français',
              es: 'Espagnol',
              'pt-BR': 'Portugais (Brésil)',
              ru: 'Russe',
              tr: 'Turc',
              ja: 'Japonais',
              ar: 'Arabe',
              'zh-CN': 'Chinois (simplifié)',
            },
          },
        },
      },
    };
    dispatchMock.mockClear();
    updateUserSettingsMock.mockClear();
    document.cookie = 'vybe_lang=it; Path=/';
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    delete globalThis.__VYBE_TEST_I18N__;
  });

  it('updates option labels when switching UI language', async () => {
    render(
      <LanguageProvider>
        <UiPreferences />
      </LanguageProvider>,
    );

    const select = screen.getByRole('combobox');

    expect(screen.getByRole('option', { name: /🇮🇹\s*Italiano/i })).toBeInTheDocument();

    fireEvent.change(select, { target: { value: 'fr' } });

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('fr');
    });

    expect(screen.getByRole('option', { name: /🇮🇹\s*Italien/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /🇫🇷\s*Français/i })).toBeInTheDocument();
  });
});
