import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import * as authApi from '../api/authApi';
import { resetAuthStatus } from '../redux/userSlice';
import { useLanguage } from '../contexts/LanguageContext';

export default function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { t } = useLanguage();
  const emailFromState = location.state?.email || '';

  const [email, setEmail] = useState(emailFromState);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendStatus, setResendStatus] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const didAutoVerify = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const emailQuery = (params.get('email') || '').trim();
    const otpQuery = (params.get('otp') || '').trim();

    if (!emailFromState && emailQuery && !email) setEmail(emailQuery);
    if (otpQuery && !otp) setOtp(otpQuery.replace(/\D/g, '').slice(0, 6));

    const normalizedOtp = otpQuery.replace(/\D/g, '').slice(0, 6);
    if (!didAutoVerify.current && emailQuery && normalizedOtp.length === 6) {
      didAutoVerify.current = true;
      setLoading(true);
      setError('');
      authApi
        .verifyEmail({ email: emailQuery, otp: normalizedOtp })
        .then(() => {
          dispatch(resetAuthStatus());
          navigate('/login', { state: { message: 'Email verificata! Ora puoi accedere.' } });
        })
        .catch((err) => {
          setError(err.response?.data?.message || 'Codice non valido o scaduto.');
        })
        .finally(() => setLoading(false));
    }
  }, [dispatch, email, emailFromState, location.search, navigate, otp]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await authApi.verifyEmail({ email, otp });
      dispatch(resetAuthStatus());
      navigate('/login', { state: { message: 'Email verificata! Ora puoi accedere.' } });
    } catch (err) {
      setError(err.response?.data?.message || 'Codice non valido o scaduto.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResendStatus('');
    setResendLoading(true);
    try {
      await authApi.resendVerification({ email });
      setResendStatus('Nuovo codice inviato! Controlla la tua email.');
    } catch (err) {
      setResendStatus(
        err.response?.data?.message || 'Errore nel reinvio. Riprova tra qualche minuto.',
      );
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-[var(--bg-base)] px-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <span className="text-4xl font-extrabold tracking-wider text-[var(--accent)]">VYBE</span>
        </div>

        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] p-8 shadow-[var(--shadow-md)]">
          <h2 className="text-2xl font-bold text-[var(--text-primary)] text-center mb-2">
            Verifica la tua email
          </h2>
          <p className="text-sm text-[var(--text-secondary)] text-center mb-6">
            Abbiamo inviato un codice a{' '}
            <strong className="text-[var(--text-primary)]">{email || 'la tua email'}</strong>.{' '}
            Inseriscilo qui sotto.
          </p>

          {error && (
            <div className="bg-[var(--error-soft)] border-l-4 border-[var(--error)] p-4 mb-4 rounded-r-[var(--radius-md)]">
              <p className="text-sm text-[var(--error)]">{error}</p>
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-4">
            {!emailFromState && (
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-3 py-3 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)]"
                  placeholder={t('auth.emailPlaceholder')}
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                Codice OTP
              </label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                maxLength={6}
                required
                className="w-full px-3 py-3 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] text-center text-2xl tracking-[0.5em] font-mono"
                placeholder={t('verifyEmail.otpPlaceholder')}
              />
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className={`w-full py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white transition-all duration-200 ${
                loading || otp.length !== 6
                  ? 'bg-[var(--accent-soft)] cursor-not-allowed'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
              }`}
            >
              {loading ? 'Verifica in corso...' : 'Verifica Account'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-[var(--border-subtle)]">
            <p className="text-sm text-[var(--text-secondary)] text-center mb-3">
              Non hai ricevuto il codice?
            </p>
            <button
              onClick={handleResend}
              disabled={resendLoading}
              className="w-full py-2 px-4 border border-[var(--border-subtle)] text-sm font-medium rounded-[var(--radius-md)] text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              {resendLoading ? 'Invio in corso...' : 'Reinvia codice'}
            </button>
            {resendStatus && (
              <p
                className={`mt-2 text-sm text-center ${resendStatus.includes('Nuovo') ? 'text-green-500' : 'text-[var(--error)]'}`}
              >
                {resendStatus}
              </p>
            )}
          </div>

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
