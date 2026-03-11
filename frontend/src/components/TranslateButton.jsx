import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import client from '../api/client';
import PropTypes from 'prop-types';

const LANGUAGE_LABELS = { 
    it: 'Italiano', 
    en: 'Inglese', 
    es: 'Spagnolo', 
    fr: 'Francese', 
    de: 'Tedesco' 
};

const TranslateButton = ({ text, className = '' }) => {
    const { currentUser } = useSelector(state => state.user);
    const targetLang = currentUser?.uiPrefs?.language || 'it';

    const [translated, setTranslated] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [showOriginal, setShowOriginal] = useState(false);

    const handleTranslate = async () => {
        if (translated) {
            setShowOriginal(!showOriginal);
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const { data } = await client.post('/translate', { 
                text, 
                targetLang 
            });
            setTranslated(data.translatedText);
            setShowOriginal(false);
        } catch (err) {
            console.error('Translation error:', err);
            setError('Traduzione non disponibile');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={className}>
            {/* Bottone trigger (visibile solo se non ancora tradotto) */}
            {!translated && (
                <button 
                    onClick={handleTranslate}
                    disabled={loading}
                    className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors mt-1"
                >
                    {loading ? (
                        <svg className="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                        </svg>
                    )}
                    {loading ? 'Traduzione...' : 'Traduci'}
                </button>
            )}

            {/* Box traduzione (visibile dopo la traduzione) */}
            {translated && (
                <div className="mt-2 p-3 bg-[var(--bg-elevated)] rounded-[var(--radius-md)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-[var(--text-muted)] font-medium">
                            {showOriginal ? 'Testo originale' : `Tradotto in ${LANGUAGE_LABELS[targetLang] || targetLang}`}
                        </span>
                        <button 
                            onClick={() => setShowOriginal(!showOriginal)}
                            className="text-xs text-[var(--accent)] hover:underline focus:outline-none"
                        >
                            {showOriginal ? 'Mostra traduzione' : 'Testo originale'}
                        </button>
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">
                        {showOriginal ? text : translated}
                    </p>
                </div>
            )}

            {/* Messaggio di errore */}
            {error && <p className="text-xs text-[var(--error)] mt-1">{error}</p>}
        </div>
    );
};

export default TranslateButton;

TranslateButton.propTypes = {
  className: PropTypes.string,
  text: PropTypes.any,
};
