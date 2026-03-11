import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetUpdateStatus } from '../../redux/userSlice';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

// Definizione delle lingue supportate
const LANGUAGES = [
    { code: 'it', label: 'Italiano',           flag: '🇮🇹', nativeLabel: 'Italiano' },
    { code: 'en', label: 'American English',   flag: '🇺🇸', nativeLabel: 'English' },
    { code: 'es', label: 'Español',            flag: '🇪🇸', nativeLabel: 'Español' },
    { code: 'fr', label: 'Français',           flag: '🇫🇷', nativeLabel: 'Français' },
    { code: 'de', label: 'Deutsch',            flag: '🇩🇪', nativeLabel: 'Deutsch' },
];

const LanguageSettings = () => {
    const dispatch = useDispatch();
    const { currentUser, settingsUpdateStatus } = useSelector((state) => state.user);
    const { language, setLanguage, t } = useLanguage();
    
    // Use current language from context
    const currentLanguage = language;

    // Reset dello stato di aggiornamento allo smontaggio del componente
    useEffect(() => {
        return () => {
            dispatch(resetUpdateStatus());
        };
    }, [dispatch]);

    const handleLanguageChange = (code) => {
        // Immediate UI update
        setLanguage(code);
        
        // Persist to backend if user is logged in
        if (currentUser) {
            dispatch(updateUserSettings({ uiPrefs: { language: code } }));
        }
    };

    const LanguageCard = ({ language, isSelected, onClick, disabled = false }) => (
        <div 
            onClick={() => !disabled && onClick(language.code)}
            className={`
                relative flex items-center justify-between p-4 cursor-pointer transition-all duration-200
                bg-[var(--bg-elevated)] border rounded-[var(--radius-md)]
                ${isSelected 
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-[var(--shadow-hover)]' 
                    : 'border-[var(--border-subtle)] hover:border-[var(--border-medium)]'
                }
                ${disabled ? 'opacity-60 cursor-not-allowed pointer-events-none' : ''}
            `}
        >
            <div className="flex items-center gap-4">
                <span className="text-3xl" role="img" aria-label={language.label}>{language.flag}</span>
                <div className="flex flex-col">
                    <span className="font-medium text-[var(--text-primary)]">{language.nativeLabel}</span>
                    <span className="text-xs text-[var(--text-secondary)]">{language.label}</span>
                </div>
            </div>
            
            {/* Checkbox cerchio */}
            <div className={`
                w-5 h-5 rounded-full border flex items-center justify-center transition-colors
                ${isSelected 
                    ? 'border-[var(--accent)] bg-[var(--accent)]' 
                    : 'border-[var(--border-medium)] bg-transparent'
                }
            `}>
                {isSelected && (
                    <div className="w-2 h-2 rounded-full bg-white" />
                )}
            </div>
        </div>
    );

    LanguageCard.propTypes = {
      disabled: PropTypes.bool,
      isSelected: PropTypes.bool,
      language: PropTypes.any,
      onClick: PropTypes.func,
    };

    return (
        <div className="space-y-6">
            {/* SEZIONE 1: Lingua della piattaforma */}
            <section>
                <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-medium text-[var(--text-primary)]">
                        {t('languageSettings.platformLanguage')}
                    </h3>
                </div>
                <p className="text-sm text-[var(--text-secondary)] mb-4">
                    {t('languageSettings.platformLanguageDesc')}
                </p>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {LANGUAGES.map((lang) => (
                        <LanguageCard 
                            key={`ui-${lang.code}`}
                            language={lang}
                            isSelected={lang.code === currentLanguage}
                            onClick={handleLanguageChange}
                            disabled={false}
                        />
                    ))}
                </div>
            </section>

            {/* FEEDBACK SAVE */}
            {settingsUpdateStatus === 'loading' && (
                <p className="text-[var(--accent)] text-sm mt-4 font-medium animate-pulse">
                    {t('languageSettings.saving')}
                </p>
            )}
            {settingsUpdateStatus === 'succeeded' && (
                <p className="text-green-500 text-sm mt-4 font-medium">
                    {t('languageSettings.saveSuccess')}
                </p>
            )}
            {settingsUpdateStatus === 'failed' && (
                <p className="text-red-500 text-sm mt-4 font-medium">
                    {t('languageSettings.saveError')}
                </p>
            )}
        </div>
    );
};

export default LanguageSettings;
