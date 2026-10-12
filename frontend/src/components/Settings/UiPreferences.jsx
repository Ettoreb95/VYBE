import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetSettingsUpdateStatus } from '../../redux/userSlice';
import ToggleSwitch from './ToggleSwitch';
import { useLanguage } from '../../contexts/LanguageContext';
import useTheme from '../../hooks/useTheme';
import { applyFontSize } from '../../utils/fontSize';
import {
  applyAccentColor,
  contrastRatio,
  normalizeHexColor,
  relativeLuminance,
} from '../../utils/accentColor';
import { applyReduceMotion } from '../../utils/reduceMotion';
import { applyDensity, normalizeDensity } from '../../utils/density';
import { applyFeedLayout, normalizeFeedLayout } from '../../utils/feedLayout';
import { normalizeLanguage } from '../../utils/normalizeLanguage';

const UiPreferences = () => {
  const dispatch = useDispatch();
  const { setTheme } = useTheme();
  const { currentUser, settingsUpdateStatus: _settingsUpdateStatus } = useSelector(
    (state) => state.user,
  );
  const { t, setLanguage, supportedLanguages, language } = useLanguage();

  const basePrefs = useMemo(
    () => ({
      darkMode: 'System',
      vibration: false,
      linkPreview: true,
      reduceMotion: false,
      density: 'comfortable',
      feedLayout: 'card',
      fontSize: 'medium',
      accentColor: '#8b5a3c',
      language: 'it',
    }),
    [],
  );

  const [localPrefs, setLocalPrefs] = useState(
    currentUser?.uiPrefs || {
      darkMode: 'System',
      vibration: false,
      linkPreview: true,
      reduceMotion: false,
      density: 'comfortable',
      feedLayout: 'card',
      fontSize: 'medium',
      accentColor: '#8b5a3c',
      language: 'it',
    },
  );

  useEffect(() => {
    setLocalPrefs(currentUser?.uiPrefs || basePrefs);
  }, [currentUser?.uiPrefs, basePrefs]);

  const prefs = localPrefs || basePrefs;
  const accentDispatchTimeoutRef = useRef(null);
  const accentButtonRefs = useRef([]);
  const customColorInputRef = useRef(null);
  const densityButtonRefs = useRef([]);

  const customAccentButton = useMemo(() => {
    const hex = normalizeHexColor(prefs.accentColor || '#8b5a3c') || '#8b5a3c';
    const l = relativeLuminance(hex) ?? 0;
    const cWhite = contrastRatio(l, 1);
    const cBlack = contrastRatio(l, 0);
    const on = cWhite >= cBlack ? '#ffffff' : '#000000';

    return { hex, on };
  }, [prefs.accentColor]);

  const applyTheme = useCallback(
    (mode) => {
      if (mode === 'On') setTheme('dark');
      else if (mode === 'Off') setTheme('light');
      else setTheme('system');
    },
    [setTheme],
  );

  const handlePrefChange = useCallback(
    (field, value) => {
      if (field === 'accentColor') {
        const next = normalizeHexColor(value);
        if (!next) return;

        setLocalPrefs((prev) => ({ ...(prev || basePrefs), accentColor: next }));
        applyAccentColor(next);

        if (accentDispatchTimeoutRef.current) {
          window.clearTimeout(accentDispatchTimeoutRef.current);
        }
        accentDispatchTimeoutRef.current = window.setTimeout(() => {
          dispatch(updateUserSettings({ uiPrefs: { accentColor: next } }));
        }, 300);
        return;
      }

      if (field === 'density') {
        const next = normalizeDensity(value);
        setLocalPrefs((prev) => ({ ...(prev || basePrefs), density: next }));
        applyDensity(next);
        dispatch(updateUserSettings({ uiPrefs: { density: next } }));
        return;
      }

      if (field === 'feedLayout') {
        const next = normalizeFeedLayout(value);
        setLocalPrefs((prev) => ({ ...(prev || basePrefs), feedLayout: next }));
        applyFeedLayout(next);
        dispatch(updateUserSettings({ uiPrefs: { feedLayout: next } }));
        return;
      }

      if (field === 'language') {
        const next = normalizeLanguage(value) || 'it';
        setLocalPrefs((prev) => ({ ...(prev || basePrefs), language: next }));
        try {
          setLanguage(next);
        } catch (_err) {
          void _err;
        }
        dispatch(updateUserSettings({ uiPrefs: { language: next } }));
        return;
      }

      setLocalPrefs((prev) => ({ ...(prev || basePrefs), [field]: value }));
      if (field === 'darkMode') {
        applyTheme(value);
      }
      if (field === 'fontSize') {
        applyFontSize(value);
      }
      if (field === 'reduceMotion') {
        applyReduceMotion(Boolean(value));
      }
      if (field === 'vibration' && value === true) {
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(20);
          }
        } catch (_err) {
          void _err;
        }
      }
      dispatch(updateUserSettings({ uiPrefs: { [field]: value } }));
    },
    [applyTheme, basePrefs, dispatch, setLanguage],
  );

  useEffect(() => {
    if (prefs.darkMode) {
      applyTheme(prefs.darkMode);
    }
  }, [prefs.darkMode, applyTheme]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const rafId = window.requestAnimationFrame(() => {
      applyFontSize(prefs.fontSize || 'medium');
    });
    return () => {
      if (typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [prefs.fontSize]);

  useEffect(() => {
    applyAccentColor(prefs.accentColor || '#8b5a3c');
  }, [prefs.accentColor]);

  useEffect(() => {
    applyReduceMotion(Boolean(prefs.reduceMotion));
  }, [prefs.reduceMotion]);

  useEffect(() => {
    if (!prefs.language) return;
    try {
      setLanguage(prefs.language);
    } catch (_err) {
      void _err;
    }
  }, [prefs.language, setLanguage]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (prefs.reduceMotion !== undefined) return;

    try {
      const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      if (mql?.matches) {
        handlePrefChange('reduceMotion', true);
      }
    } catch (_err) {
      void _err;
    }
  }, [prefs.reduceMotion, handlePrefChange]);

  useEffect(() => {
    return () => {
      if (accentDispatchTimeoutRef.current) {
        window.clearTimeout(accentDispatchTimeoutRef.current);
        accentDispatchTimeoutRef.current = null;
      }
      dispatch(resetSettingsUpdateStatus());
    };
  }, [dispatch]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold mb-2 text-[var(--text-primary)]">
          {t('uiPreferences.title')}
        </h2>
        <p className="text-[var(--text-secondary)] mb-6">{t('uiPreferences.subtitle')}</p>
      </div>

      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[var(--border-subtle)] pb-4">
          <div className="mb-2 md:mb-0">
            <h3 className="font-medium text-[var(--text-primary)]">
              {t('uiPreferences.appearance')}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {t('uiPreferences.appearanceDesc')}
            </p>
          </div>
          <div className="flex items-center space-x-4 text-[var(--text-primary)]">
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="radio"
                className="form-radio text-[var(--accent)] focus:ring-[var(--accent-soft)] bg-[var(--bg-elevated)] border-[var(--border-subtle)]"
                name="darkMode"
                value="Off"
                checked={prefs.darkMode === 'Off'}
                onChange={() => handlePrefChange('darkMode', 'Off')}
              />
              <span className="ml-2">{t('uiPreferences.light')}</span>
            </label>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="radio"
                className="form-radio text-[var(--accent)] focus:ring-[var(--accent-soft)] bg-[var(--bg-elevated)] border-[var(--border-subtle)]"
                name="darkMode"
                value="On"
                checked={prefs.darkMode === 'On'}
                onChange={() => handlePrefChange('darkMode', 'On')}
              />
              <span className="ml-2">{t('uiPreferences.dark')}</span>
            </label>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="radio"
                className="form-radio text-[var(--accent)] focus:ring-[var(--accent-soft)] bg-[var(--bg-elevated)] border-[var(--border-subtle)]"
                name="darkMode"
                value="System"
                checked={prefs.darkMode === 'System'}
                onChange={() => handlePrefChange('darkMode', 'System')}
              />
              <span className="ml-2">{t('uiPreferences.system')}</span>
            </label>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[var(--border-subtle)] pb-4">
          <div className="mb-2 md:mb-0">
            <h3 className="font-medium text-[var(--text-primary)]">
              {t('uiPreferences.accentColor')}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {t('uiPreferences.accentColorDesc')}
            </p>
          </div>
          <div
            data-testid="ui-accent-radiogroup"
            className="flex items-center gap-2 flex-wrap"
            role="radiogroup"
            aria-label={t('uiPreferences.accentColor')}
          >
            {[
              '#6366f1',
              '#8b5cf6',
              '#ec4899',
              '#ef4444',
              '#f97316',
              '#eab308',
              '#22c55e',
              '#0ea5e9',
              '#8b5a3c',
            ].map((hex, idx, arr) => {
              const active = (prefs.accentColor || '#8b5a3c') === hex;
              return (
                <button
                  key={hex}
                  type="button"
                  ref={(el) => {
                    accentButtonRefs.current[idx] = el;
                  }}
                  role="radio"
                  aria-checked={active}
                  aria-label={hex}
                  onClick={() => handlePrefChange('accentColor', hex)}
                  onKeyDown={(e) => {
                    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                    e.preventDefault();
                    const dir = e.key === 'ArrowRight' ? 1 : -1;
                    const nextIndex = (idx + dir + arr.length) % arr.length;
                    accentButtonRefs.current[nextIndex]?.focus();
                    handlePrefChange('accentColor', arr[nextIndex]);
                  }}
                  className={`w-7 h-7 rounded-full cursor-pointer flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] ${
                    active
                      ? 'ring-2 ring-offset-2 ring-[var(--accent)] ring-offset-[var(--bg-base)]'
                      : ''
                  }`}
                  style={{ backgroundColor: hex }}
                >
                  {active && (
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="text-[var(--text-on-accent)]"
                      aria-hidden="true"
                    >
                      <path
                        d="M20 6L9 17L4 12"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>
              );
            })}

            <input
              ref={customColorInputRef}
              type="color"
              value={prefs.accentColor || '#8b5a3c'}
              onChange={(e) => handlePrefChange('accentColor', e.target.value)}
              className="sr-only"
              aria-label={t('uiPreferences.accentColor')}
            />
            <button
              type="button"
              onClick={() => customColorInputRef.current?.click()}
              data-testid="ui-custom-accent-button"
              className="w-7 h-7 rounded-full cursor-pointer flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
              style={{
                backgroundImage:
                  'conic-gradient(from 90deg, #ef4444, #f97316, #eab308, #22c55e, #0ea5e9, #6366f1, #8b5cf6, #ec4899, #ef4444)',
                backgroundColor: '#ffffff',
                padding: '2px',
              }}
              aria-label={t('uiPreferences.accentColor')}
            >
              <span
                className="w-full h-full rounded-full flex items-center justify-center border border-[var(--border)]"
                style={{ backgroundColor: customAccentButton.hex }}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  style={{ color: customAccentButton.on }}
                >
                  <path
                    d="M12 5v14M5 12h14"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[var(--border-subtle)] pb-4">
          <div className="mb-2 md:mb-0">
            <h3 className="font-medium text-[var(--text-primary)]">
              {t('uiPreferences.fontSize')}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {t('uiPreferences.fontSizeDesc')}
            </p>
          </div>
          <div
            className="flex items-center gap-2"
            role="radiogroup"
            aria-label={t('uiPreferences.fontSize')}
          >
            {[
              { value: 'small', label: t('uiPreferences.fontSmall') },
              { value: 'medium', label: t('uiPreferences.fontMedium') },
              { value: 'large', label: t('uiPreferences.fontLarge') },
            ].map((opt) => {
              const active = (prefs.fontSize || 'medium') === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`cursor-pointer px-3 py-2 rounded-[var(--radius-md)] text-sm font-bold transition-all focus-within:outline-none focus-within:ring-2 focus-within:ring-[var(--accent-soft)] ${
                    active
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-transparent border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="fontSize"
                    value={opt.value}
                    className="sr-only"
                    checked={(prefs.fontSize || 'medium') === opt.value}
                    onChange={() => handlePrefChange('fontSize', opt.value)}
                    aria-label={opt.label}
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[var(--border-subtle)] pb-4">
          <div className="mb-2 md:mb-0">
            <h3 className="font-medium text-[var(--text-primary)]">{t('uiPreferences.density')}</h3>
            <p className="text-sm text-[var(--text-secondary)]">{t('uiPreferences.densityDesc')}</p>
          </div>

          <div className="grid grid-cols-3 gap-3 w-full md:w-auto">
            {[
              { value: 'compact', label: t('uiPreferences.densityCompact') },
              { value: 'comfortable', label: t('uiPreferences.densityComfortable') },
              { value: 'cozy', label: t('uiPreferences.densityCozy') },
            ].map((opt, idx, arr) => {
              const active = (prefs.density || 'comfortable') === opt.value;

              const icon =
                opt.value === 'compact' ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="4" y="7" width="16" height="2" rx="1" fill="currentColor" />
                    <rect x="4" y="11" width="16" height="2" rx="1" fill="currentColor" />
                    <rect x="4" y="15" width="16" height="2" rx="1" fill="currentColor" />
                  </svg>
                ) : opt.value === 'comfortable' ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="4" y="6" width="16" height="3" rx="1.5" fill="currentColor" />
                    <rect x="4" y="11" width="16" height="3" rx="1.5" fill="currentColor" />
                    <rect x="4" y="16" width="16" height="3" rx="1.5" fill="currentColor" />
                  </svg>
                ) : (
                  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="4" y="6" width="16" height="4" rx="2" fill="currentColor" />
                    <rect x="4" y="14" width="16" height="4" rx="2" fill="currentColor" />
                  </svg>
                );

              return (
                <div
                  key={opt.value}
                  ref={(el) => {
                    densityButtonRefs.current[idx] = el;
                  }}
                  role="button"
                  aria-pressed={active}
                  aria-label={opt.label}
                  tabIndex={0}
                  onClick={() => handlePrefChange('density', opt.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handlePrefChange('density', opt.value);
                      return;
                    }
                    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                    e.preventDefault();
                    const dir = e.key === 'ArrowRight' ? 1 : -1;
                    const nextIndex = (idx + dir + arr.length) % arr.length;
                    densityButtonRefs.current[nextIndex]?.focus();
                    handlePrefChange('density', arr[nextIndex].value);
                  }}
                  className={`flex flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] px-3 py-3 cursor-pointer transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] ${
                    active
                      ? 'border-2 border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="text-[var(--text-primary)]">{icon}</div>
                  <div className="text-xs font-bold">{opt.label}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[var(--border-subtle)] pb-4">
          <div className="mb-2 md:mb-0">
            <h3 className="font-medium text-[var(--text-primary)]">
              {t('uiPreferences.language')}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {t('uiPreferences.languageDesc')}
            </p>
          </div>

          <select
            value={prefs.language || language || 'it'}
            onChange={(e) => handlePrefChange('language', e.target.value)}
            className="mt-1 block w-full max-w-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
          >
            {supportedLanguages.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {(opt.flag ? `${opt.flag} ` : '') +
                  t(`language.names.${opt.code}`, undefined, opt.nativeLabel || opt.label)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[var(--border-subtle)] pb-4">
          <div className="mb-2 md:mb-0">
            <h3 className="font-medium text-[var(--text-primary)]">
              {t('uiPreferences.feedLayout')}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {t('uiPreferences.feedLayoutDesc')}
            </p>
          </div>

          <div className="flex gap-2 p-1 bg-[var(--bg-elevated)] rounded-[var(--radius-md)]">
            <button
              type="button"
              aria-label={t('uiPreferences.feedLayoutCard')}
              aria-pressed={(prefs.feedLayout || 'card') === 'card'}
              onClick={() => handlePrefChange('feedLayout', 'card')}
              className={`flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] transition-all duration-200 ease-in-out ${
                (prefs.feedLayout || 'card') === 'card'
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="4" width="7" height="7" rx="1.5" fill="currentColor" />
                <rect x="13" y="4" width="7" height="7" rx="1.5" fill="currentColor" />
                <rect x="4" y="13" width="7" height="7" rx="1.5" fill="currentColor" />
                <rect x="13" y="13" width="7" height="7" rx="1.5" fill="currentColor" />
              </svg>
              <span className="text-sm font-bold">{t('uiPreferences.feedLayoutCard')}</span>
            </button>

            <button
              type="button"
              aria-label={t('uiPreferences.feedLayoutList')}
              aria-pressed={(prefs.feedLayout || 'card') === 'list'}
              onClick={() => handlePrefChange('feedLayout', 'list')}
              className={`flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] transition-all duration-200 ease-in-out ${
                (prefs.feedLayout || 'card') === 'list'
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="6" width="16" height="2" rx="1" fill="currentColor" />
                <rect x="4" y="11" width="16" height="2" rx="1" fill="currentColor" />
                <rect x="4" y="16" width="16" height="2" rx="1" fill="currentColor" />
              </svg>
              <span className="text-sm font-bold">{t('uiPreferences.feedLayoutList')}</span>
            </button>
          </div>
        </div>

        <ToggleSwitch
          label={t('uiPreferences.hapticFeedback')}
          description={t('uiPreferences.hapticDesc')}
          checked={prefs.vibration}
          onChange={(val) => handlePrefChange('vibration', val)}
        />
        <ToggleSwitch
          label={t('uiPreferences.reduceMotion')}
          description={t('uiPreferences.reduceMotionDesc')}
          checked={prefs.reduceMotion}
          onChange={(val) => handlePrefChange('reduceMotion', val)}
        />
        <ToggleSwitch
          label={t('uiPreferences.linkPreviews')}
          description={t('uiPreferences.linkPreviewsDesc')}
          checked={prefs.linkPreview}
          onChange={(val) => handlePrefChange('linkPreview', val)}
        />
      </div>
    </div>
  );
};

export default UiPreferences;
