import { useState } from 'react';
import { setup2FA, verify2FA } from '../../api/authApi';
import { useLanguage } from '../../contexts/LanguageContext';

export default function TwoFactorSetup() {
    const { t } = useLanguage();
    const [qrCode, setQrCode] = useState(null);
    const [token, setToken] = useState('');
    const [status, setStatus] = useState('idle'); // idle | setup | done
    const [error, setError] = useState(null);

    const startSetup = async () => {
        try {
            setError(null);
            const data = await setup2FA();
            setQrCode(data.qrCode);
            setStatus('setup');
        } catch (err) {
            setError(err.response?.data?.message || 'Errore durante il setup 2FA');
        }
    };

    const confirmSetup = async () => {
        try {
            setError(null);
            await verify2FA(token);
            setStatus('done');
        } catch (err) {
            setError(err.response?.data?.message || 'Codice non valido');
        }
    };

    return (
        <div className="bg-[var(--bg-card)] p-6 rounded-lg shadow-sm border border-[var(--border)]">
            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">
                {t('accountSecurity.twoFactorTitle') || 'Autenticazione a Due Fattori (2FA)'}
            </h3>
            
            {error && (
                <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md text-sm">
                    {error}
                </div>
            )}

            {status === 'idle' && (
                <div>
                    <p className="text-[var(--text-muted)] mb-4">
                        {t('accountSecurity.twoFactorDesc') || 'Aumenta la sicurezza del tuo account richiedendo un codice dal tuo telefono quando accedi.'}
                    </p>
                    <button 
                        onClick={startSetup}
                        className="px-4 py-2 bg-[var(--accent)] text-white rounded-md hover:opacity-90 transition-opacity font-medium"
                    >
                        {t('accountSecurity.enable2FA') || 'Attiva Autenticazione 2FA'}
                    </button>
                </div>
            )}

            {status === 'setup' && (
                <div className="space-y-4">
                    <p className="text-[var(--text-primary)] font-medium">
                        1. {t('accountSecurity.scanQR') || 'Scannerizza con Google Authenticator / Aegis / Raivo:'}
                    </p>
                    <div className="flex justify-center p-4 bg-white rounded-lg w-fit mx-auto">
                        <img src={qrCode} alt="QR Code 2FA" className="w-48 h-48" />
                    </div>
                    
                    <div className="mt-4">
                        <p className="text-[var(--text-primary)] font-medium mb-2">
                            2. {t('accountSecurity.enterCode') || 'Inserisci il codice a 6 cifre:'}
                        </p>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                placeholder="000000"
                                value={token}
                                onChange={e => setToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                className="px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--bg-base)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] w-32 text-center tracking-widest"
                            />
                            <button 
                                onClick={confirmSetup}
                                disabled={token.length !== 6}
                                className="px-4 py-2 bg-[var(--accent)] text-white rounded-md hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {t('common.confirm') || 'Conferma'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {status === 'done' && (
                <div className="flex items-center gap-2 text-green-600 bg-green-50 p-3 rounded-md border border-green-200">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <p className="font-medium">{t('accountSecurity.2faSuccess') || '2FA attivato con successo!'}</p>
                </div>
            )}
        </div>
    );
}
