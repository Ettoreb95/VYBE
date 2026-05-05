import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi';

function maskEmail(email) {
  const trimmed = String(email || '').trim();
  const at = trimmed.indexOf('@');
  if (at <= 0) return trimmed;
  const user = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  const maskedUser = `${user[0]}***`;
  return `${maskedUser}@${domain}`;
}

export default function ConfirmPending() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || '';
  const masked = useMemo(() => maskEmail(email), [email]);

  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const handleResend = async () => {
    if (!email) return;
    setStatus('');
    setLoading(true);
    try {
      const res = await authApi.resendConfirmation({ email });
      setStatus(res?.message || 'Email reinviata.');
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
            <div className="relative">
              <div className="w-16 h-16 rounded-full bg-[var(--accent-soft)] animate-pulse"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-[var(--accent)]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M4 4h16v16H4z" stroke="none" />
                  <path d="M4 8l8 5 8-5" />
                </svg>
              </div>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-[var(--text-primary)] text-center mb-2">
            Controlla la tua email
          </h2>
          <p className="text-sm text-[var(--text-secondary)] text-center mb-6">
            Ti abbiamo inviato un link di conferma a{' '}
            <strong className="text-[var(--text-primary)]">{masked || 'la tua email'}</strong>.
          </p>

          {!email && (
            <div className="bg-[var(--error-soft)] border-l-4 border-[var(--error)] p-4 mb-4 rounded-r-[var(--radius-md)]">
              <p className="text-sm text-[var(--error)]">
                Email mancante. Torna alla registrazione e riprova.
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={!email || loading}
            onClick={handleResend}
            className={`w-full py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white transition-all duration-200 ${
              !email || loading
                ? 'bg-[var(--accent-soft)] cursor-not-allowed'
                : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
            }`}
          >
            {loading ? 'Invio in corso...' : 'Reinvia email di conferma'}
          </button>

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
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="text-sm text-[var(--accent)] hover:text-[var(--accent-hover)]"
            >
              Vai al login
            </button>
            <div className="mt-2">
              <Link
                to="/signup"
                className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Crea un altro account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
