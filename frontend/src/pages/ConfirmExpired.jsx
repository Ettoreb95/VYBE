import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi';
import { useLanguage } from '../contexts/LanguageContext';

export default function ConfirmExpired() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const handleResend = async (e) => {
    e.preventDefault();
    setStatus('');
    setLoading(true);
    try {
      const res = await authApi.resendConfirmation({ email: email.trim() });
      setStatus(res?.message || 'Email reinviata.');
      navigate('/confirm-pending', { state: { email: email.trim() } });
    } catch (err) {
      setStatus(err?.response?.data?.message || 'Errore nel reinvio. Riprova tra qualche minuto.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-[var(--bg-base)] px-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <span className="text-4xl font-extrabold tracking-wider text-[var(--accent)]">VYBE</span>
        </div>

        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] p-8 shadow-[var(--shadow-md)]">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-full bg-[var(--warning-soft)] flex items-center justify-center">
              <svg
                className="w-8 h-8 text-[var(--warning)]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 6v6l4 2" />
                <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-[var(--text-primary)] text-center mb-2">
            Link scaduto
          </h2>
          <p className="text-sm text-[var(--text-secondary)] text-center mb-6">
            Inserisci la tua email per ricevere un nuovo link di conferma.
          </p>

          <form onSubmit={handleResend} className="space-y-4" noValidate>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3 py-3 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)]"
              placeholder={t('auth.emailPlaceholder')}
            />

            <button
              type="submit"
              disabled={loading || !email.trim()}
              className={`w-full py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white transition-all duration-200 ${
                loading || !email.trim()
                  ? 'bg-[var(--accent-soft)] cursor-not-allowed'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
              }`}
            >
              {loading ? 'Invio in corso...' : 'Reinvia email di conferma'}
            </button>
          </form>

          {status && (
            <p
              className={`mt-3 text-sm text-center ${
                status.toLowerCase().includes('errore') ? 'text-[var(--error)]' : 'text-green-500'
              }`}
            >
              {status}
            </p>
          )}

          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="text-sm text-[var(--accent)] hover:text-[var(--accent-hover)]"
            >
              Torna al login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
