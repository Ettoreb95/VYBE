import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetUpdateStatus } from '../../redux/userSlice';

// Definizione delle lingue supportate
const LANGUAGES = [
    { code: 'it', label: 'Italiano',           flag: '🇮🇹', nativeLabel: 'Italiano' },
    { code: 'en', label: 'Inglese americano',  flag: '🇺🇸', nativeLabel: 'English' },
    { code: 'es', label: 'Spagnolo',           flag: '🇪🇸', nativeLabel: 'Español' },
    { code: 'fr', label: 'Francese',           flag: '🇫🇷', nativeLabel: 'Français' },
    { code: 'de', label: 'Tedesco',            flag: '🇩🇪', nativeLabel: 'Deutsch' },
];

const LanguageSettings = () => {
    const dispatch = useDispatch();
    const { currentUser, updateStatus } = useSelector((state) => state.user);
    
    // Default a 'it' se non impostato
    const currentLanguage = currentUser?.uiPrefs?.language || 'it';

    // Reset dello stato di aggiornamento allo smontaggio del componente
    useEffect(() => {
        return () => {
            dispatch(resetUpdateStatus());
        };
    }, [dispatch]);

    const handleLanguageChange = (code) => {
        // TODO v1.1: separare in uiLanguage e translationLanguage quando i18n sarà implementato
        // Per ora le due sezioni salvano lo stesso campo (language)
        dispatch(updateUserSettings({ uiPrefs: { language: code } }));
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

    return (
        <div className="space-y-6">
            {/* SEZIONE 1: Lingua della piattaforma */}
            <section>
                <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-medium text-[var(--text-primary)]">
                        Lingua della piattaforma
                    </h3>
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-[var(--warning)]/10 text-[var(--warning)] border border-[var(--warning)]/20">
                        Prossimamente
                    </span>
                </div>
                <p className="text-sm text-[var(--text-secondary)] mb-4">
                    La lingua usata per l'interfaccia di VYBE (disponibile nelle prossime versioni)
                </p>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 opacity-60 pointer-events-none cursor-not-allowed">
                    {LANGUAGES.map((lang) => (
                        <LanguageCard 
                            key={`ui-${lang.code}`}
                            language={lang}
                            isSelected={lang.code === currentLanguage}
                            onClick={handleLanguageChange}
                            disabled={true}
                        />
                    ))}
                </div>
            </section>

            {/* Divider */}
            <div className="border-t border-[var(--border-subtle)] mt-6 pt-6"></div>

            {/* SEZIONE 2: Lingua di traduzione contenuti */}
            <section>
                <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-medium text-[var(--text-primary)]">
                        Lingua di traduzione contenuti
                    </h3>
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-[var(--success)]/10 text-[var(--success)] border border-[var(--success)]/20">
                        Attivo
                    </span>
                </div>
                <p className="text-sm text-[var(--text-secondary)] mb-4">
                    Thread e commenti verranno tradotti in questa lingua quando premi 'Traduci'
                </p>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {LANGUAGES.map((lang) => (
                        <LanguageCard 
                            key={`trans-${lang.code}`}
                            language={lang}
                            isSelected={lang.code === currentLanguage}
                            onClick={handleLanguageChange}
                            disabled={false}
                        />
                    ))}
                </div>
            </section>

            {/* FEEDBACK SAVE */}
            {updateStatus === 'loading' && (
                <p className="text-[var(--accent)] text-sm mt-4 font-medium animate-pulse">
                    Salvataggio...
                </p>
            )}
            {updateStatus === 'succeeded' && (
                <p className="text-[var(--success)] text-sm mt-4 font-medium">
                    ✓ Lingua aggiornata
                </p>
            )}
            {updateStatus === 'failed' && (
                <p className="text-[var(--error)] text-sm mt-4 font-medium">
                    Errore nel salvataggio.
                </p>
            )}
        </div>
    );
};

export default LanguageSettings;
