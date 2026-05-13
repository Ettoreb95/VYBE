import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetSettingsUpdateStatus } from '../../redux/userSlice';
import ToggleSwitch from './ToggleSwitch';
import { useLanguage } from '../../contexts/LanguageContext';
import useTheme from '../../hooks/useTheme';
import { applyFontSize } from '../../utils/fontSize';
import { applyAccentColor, normalizeHexColor } from '../../utils/accentColor';
import { applyReduceMotion } from '../../utils/reduceMotion';

const UiPreferences = () => {
  const dispatch = useDispatch();
  const { setTheme } = useTheme();
  const { currentUser, settingsUpdateStatus: _settingsUpdateStatus } = useSelector(
    (state) => state.user,
  );
  const { t } = useLanguage();

  const basePrefs = useMemo(
    () => ({
      darkMode: 'System',
      vibration: false,
      linkPreview: true,
      reduceMotion: false,
      fontSize: 'medium',
      accentColor: '#6366f1',
    }),
    [],
  );

  const [localPrefs, setLocalPrefs] = useState(
    currentUser?.uiPrefs || {
      darkMode: 'System',
      vibration: false,
      linkPreview: true,
      reduceMotion: false,
      fontSize: 'medium',
      accentColor: '#6366f1',
    },
  );

  useEffect(() => {
    setLocalPrefs(currentUser?.uiPrefs || basePrefs);
  }, [currentUser?.uiPrefs, basePrefs]);

  const prefs = localPrefs || basePrefs;
  const accentDispatchTimeoutRef = useRef(null);
  const accentButtonRefs = useRef([]);
  const customColorInputRef = useRef(null);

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
    [applyTheme, basePrefs, dispatch],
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
      window.cancelAnimationFrame(rafId);
    };
  }, [prefs.fontSize]);

  useEffect(() => {
    applyAccentColor(prefs.accentColor || '#6366f1');
  }, [prefs.accentColor]);

  useEffect(() => {
    applyReduceMotion(Boolean(prefs.reduceMotion));
  }, [prefs.reduceMotion]);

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
            ].map((hex, idx, arr) => {
              const active = (prefs.accentColor || '#6366f1') === hex;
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
              value={prefs.accentColor || '#6366f1'}
              onChange={(e) => handlePrefChange('accentColor', e.target.value)}
              className="sr-only"
              aria-label={t('uiPreferences.accentColor')}
            />
            <button
              type="button"
              onClick={() => customColorInputRef.current?.click()}
              className="w-7 h-7 rounded-full cursor-pointer flex items-center justify-center border border-[var(--border)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
              style={{ backgroundColor: prefs.accentColor || '#6366f1' }}
              aria-label={t('uiPreferences.accentColor')}
            />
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
