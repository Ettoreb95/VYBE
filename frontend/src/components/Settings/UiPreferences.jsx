import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetSettingsUpdateStatus } from '../../redux/userSlice';
import ToggleSwitch from './ToggleSwitch';
import { useLanguage } from '../../contexts/LanguageContext';

const UiPreferences = () => {
  const dispatch = useDispatch();
  const { currentUser, settingsUpdateStatus: _settingsUpdateStatus } = useSelector(
    (state) => state.user,
  );
  const prefs = currentUser?.uiPrefs || { darkMode: 'System', vibration: false, linkPreview: true };
  const { t } = useLanguage();

  const applyTheme = (mode) => {
    const root = document.documentElement;
    if (mode === 'On') root.classList.add('dark');
    else if (mode === 'Off') root.classList.remove('dark');
    else {
      // System: usa prefers-color-scheme
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      prefersDark ? root.classList.add('dark') : root.classList.remove('dark');
    }
  };

  const handlePrefChange = (field, value) => {
    if (field === 'darkMode') {
      applyTheme(value);
    }
    dispatch(updateUserSettings({ uiPrefs: { [field]: value } }));
  };

  useEffect(() => {
    if (prefs.darkMode) {
      applyTheme(prefs.darkMode);
    }
  }, [prefs.darkMode]);

  useEffect(() => {
    return () => {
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
              {t('uiPreferences.appearanceDesc', 'Choose your preferred theme.')}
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

        <ToggleSwitch
          label={t('uiPreferences.hapticFeedback')}
          description={t('uiPreferences.hapticDesc')}
          checked={prefs.vibration}
          onChange={(val) => handlePrefChange('vibration', val)}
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
