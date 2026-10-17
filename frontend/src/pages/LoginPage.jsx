import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { resetAuthStatus, setCurrentUser } from '../redux/userSlice';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import { useLanguage } from '../contexts/LanguageContext';
import * as authApi from '../api/authApi';

const EYE_BUTTON_STYLE = {
  width: '30px',
  height: '30px',
  minWidth: '30px',
  minHeight: '30px',
  flex: '0 0 30px',
};

const EYE_ICON_STYLE = {
  width: '16px',
  height: '16px',
  minWidth: '16px',
  minHeight: '16px',
  display: 'block',
};

const AUTH_FIELD_STYLE = {
  height: '56px',
  minHeight: '56px',
  boxSizing: 'border-box',
};

// Account di test locale: compilato dal pulsante dev in fondo al form.
const TEST_ACCOUNT = { email: 'test@vybe.com', password: 'Password123!' };

const PASSWORD_INPUT_STYLE = {
  height: '100%',
  boxSizing: 'border-box',
};

const EyeOpenIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    className="h-8 w-8"
    style={EYE_ICON_STYLE}
    aria-hidden="true"
  >
    <path
      d="M1.75 12S5.5 6.5 12 6.5 22.25 12 22.25 12 18.5 17.5 12 17.5 1.75 12 1.75 12Z"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 15.25a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5Z"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M12 13.2a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Z" fill="currentColor" />
  </svg>
);

const EyeClosedIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    className="h-8 w-8"
    style={EYE_ICON_STYLE}
    aria-hidden="true"
  >
    <path
      d="M1.75 12S5.5 6.5 12 6.5 22.25 12 22.25 12 18.5 17.5 12 17.5 1.75 12 1.75 12Z"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 15.25a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5Z"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4.25 4.25 19.75 19.75"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const LoginPage = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useSelector((state) => state.user);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [submitStatus, setSubmitStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [twoFactorChallenge, setTwoFactorChallenge] = useState(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [resendMessage, setResendMessage] = useState('');

  const isDev = import.meta.env.DEV;

  useEffect(() => {
    try {
      const rememberedEmail = localStorage.getItem('rememberedEmail') || '';
      if (rememberedEmail) {
        setEmail(rememberedEmail);
        setRememberMe(true);
      }
    } catch (_err) {
      void _err;
    }
  }, []);

  const handleEnterToNextField = (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    e.preventDefault();
    const form = e.currentTarget?.form || e.currentTarget?.closest?.('form');
    if (!form) return;
    const fields = Array.from(form.querySelectorAll('input, textarea, select')).filter((el) => {
      if (!el || el.disabled) return false;
      if (el.tagName === 'INPUT') {
        const t = String(el.getAttribute('type') || '').toLowerCase();
        if (t === 'hidden' || t === 'checkbox' || t === 'radio') return false;
      }
      return true;
    });
    const index = fields.indexOf(e.currentTarget);
    if (index < 0) return;
    const next = fields[index + 1];
    if (next) {
      next.focus();
      return;
    }
    if (typeof form.requestSubmit === 'function') {
      form.requestSubmit();
    }
  };

  const inputClassName = useMemo(
    () =>
      'appearance-none block w-full px-4 py-3 border border-[var(--glass-border)] bg-[var(--bg-elevated)]/95 placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[18px] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-[var(--shadow-sm)] transition-all duration-200 resize-none leading-tight',
    [],
  );

  const passwordFieldWrapperClassName = useMemo(
    () =>
      'flex w-full items-center rounded-[18px] border border-[var(--glass-border)] bg-[var(--bg-elevated)]/95 shadow-[var(--shadow-sm)] transition-all duration-200 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent-soft)]',
    [],
  );

  const passwordToggleClassName = useMemo(
    () =>
      'mr-3 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--bg-surface)] text-[var(--accent)] shadow-[var(--shadow-sm)] transition-all duration-200 hover:scale-105 hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] disabled:cursor-not-allowed disabled:opacity-70',
    [],
  );

  const passwordInputClassName = useMemo(
    () =>
      'min-w-0 h-full flex-1 self-stretch appearance-none border-0 bg-transparent px-3 text-[var(--text-primary)] placeholder-[var(--text-secondary)] leading-tight focus:outline-none focus:ring-0 sm:text-sm',
    [],
  );

  useEffect(() => {
    if (currentUser) {
      const from = location.state?.from?.pathname || '/';
      navigate(from, { replace: true });
    }
  }, [currentUser, navigate, location]);

  useEffect(() => {
    return () => {
      dispatch(resetAuthStatus());
    };
  }, [dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setResendMessage('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage(t('auth.validation.required'));
      return;
    }
    try {
      if (rememberMe) {
        localStorage.setItem('rememberedEmail', trimmedEmail);
      } else {
        localStorage.removeItem('rememberedEmail');
      }
    } catch (_err) {
      void _err;
    }
    setSubmitStatus('loading');
    try {
      const data = await authApi.login({ email: trimmedEmail, password, rememberMe });
      if (data?.requires_2fa) {
        setTwoFactorChallenge({
          method: 'email',
          maskedEmail: data.masked_email || '',
        });
        setTwoFactorCode('');
        setSubmitStatus('challenge');
        return;
      }
      if (data?.requiresOtp && data?.tempToken) {
        setTwoFactorChallenge({
          method: 'app',
          tempToken: data.tempToken,
        });
        setTwoFactorCode('');
        setSubmitStatus('challenge');
        return;
      }
      if (data?.user) {
        dispatch(setCurrentUser(data.user));
        setSubmitStatus('succeeded');
        return;
      }
      setSubmitStatus('failed');
      setErrorMessage(data?.message || t('common.error'));
    } catch (err) {
      setSubmitStatus('failed');
      setErrorMessage(err?.response?.data?.message || err?.message || t('common.error'));
    }
  };

  const handleVerifyTwoFactor = async (e) => {
    e.preventDefault();
    const otp = String(twoFactorCode || '').trim();
    if (!otp) {
      setErrorMessage('Inserisci il codice 2FA.');
      return;
    }
    if (!twoFactorChallenge) return;

    setSubmitStatus('loading');
    setErrorMessage('');
    setResendMessage('');

    try {
      if (twoFactorChallenge.method === 'email') {
        await authApi.verifyLoginOtp({ otp });
      } else {
        await authApi.confirmLogin2FA({
          otp,
          tempToken: twoFactorChallenge.tempToken,
        });
      }

      const current = await authApi.getCurrentUser();
      dispatch(setCurrentUser(current.user));
      setSubmitStatus('succeeded');
      setTwoFactorChallenge(null);
    } catch (err) {
      setSubmitStatus('failed');
      setErrorMessage(err?.response?.data?.message || err?.message || t('common.error'));
    }
  };

  const handleResendOtp = async () => {
    setErrorMessage('');
    setResendMessage('');
    setSubmitStatus('loading');
    try {
      const data = await authApi.resendLoginOtp();
      setSubmitStatus('challenge');
      setResendMessage(data?.message || 'Codice inviato di nuovo.');
    } catch (err) {
      setSubmitStatus('failed');
      setErrorMessage(err?.response?.data?.message || err?.message || t('common.error'));
    }
  };

  const handleBackToCredentials = () => {
    setTwoFactorChallenge(null);
    setTwoFactorCode('');
    setSubmitStatus('idle');
    setErrorMessage('');
    setResendMessage('');
  };

  const blockPasswordExport = (e) => {
    e.preventDefault();
  };

  const handleDemoLogin = () => {
    try {
      localStorage.setItem('isDemo', 'true');
    } catch (_err) {
      void _err;
    }
    dispatch(
      setCurrentUser({
        _id: 'mock-user-id',
        username: 'DemoUser',
        email: 'demo@vybe.com',
        profileImage: 'https://ui-avatars.com/api/?name=Demo+User&background=8B5A3C&color=fff',
        createdAt: new Date().toISOString(),
      }),
    );
  };

  const handleFillTestCredentials = () => {
    setEmail(TEST_ACCOUNT.email);
    setPassword(TEST_ACCOUNT.password);
    setErrorMessage('');
    setResendMessage('');
    setSubmitStatus('idle');
  };

  return (
    <>
      <div className="space-y-5">
        <div className="glass-surface px-4 py-4 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 text-center">
              <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.05em] text-[var(--text-primary)]">
                {t('auth.login')}
              </h2>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-center text-sm text-[var(--text-secondary)]">
            {t('auth.noAccount')}{' '}
            <Link
              to="/signup"
              className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]"
            >
              {t('auth.signup')}
            </Link>
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="mt-5 rounded-[20px] border border-[var(--error-soft)] bg-[var(--error-soft)]/70 p-4 shadow-[var(--shadow-sm)]">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-[var(--error)]" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-[var(--error)]">{errorMessage}</p>
            </div>
          </div>
        </div>
      )}

      {resendMessage && (
        <div className="mt-5 rounded-[20px] border border-[var(--accent-soft)] bg-[var(--accent-soft)]/20 p-4 text-sm text-[var(--text-primary)] shadow-[var(--shadow-sm)]">
          {resendMessage}
        </div>
      )}

      {!twoFactorChallenge ? (
        <form className="mt-6 space-y-6" onSubmit={handleSubmit} noValidate>
          <div className="space-y-4">
            <div>
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={handleEnterToNextField}
                className={inputClassName}
                style={AUTH_FIELD_STYLE}
                placeholder={t('auth.email')}
                aria-label={t('auth.email')}
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={submitStatus === 'loading'}
              />
            </div>

            <div className={passwordFieldWrapperClassName} style={AUTH_FIELD_STYLE}>
              <input
                type={passwordVisible ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={handleEnterToNextField}
                className={passwordInputClassName}
                style={PASSWORD_INPUT_STYLE}
                placeholder={t('auth.password')}
                aria-label={t('auth.password')}
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={submitStatus === 'loading'}
                onCopy={blockPasswordExport}
                onCut={blockPasswordExport}
                onDragStart={blockPasswordExport}
              />
              <button
                type="button"
                onClick={() => setPasswordVisible((v) => !v)}
                className={passwordToggleClassName}
                style={EYE_BUTTON_STYLE}
                aria-label={passwordVisible ? t('common.hide') : t('common.show')}
                title={passwordVisible ? t('common.hide') : t('common.show')}
                disabled={submitStatus === 'loading'}
              >
                {passwordVisible ? <EyeClosedIcon /> : <EyeOpenIcon />}
                <span className="sr-only">
                  {passwordVisible ? t('common.hide') : t('common.show')}
                </span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
              <button
                type="button"
                onClick={() => setRememberMe((v) => !v)}
                className="inline-flex h-5 w-5 items-center justify-center rounded border border-[var(--glass-border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
                aria-pressed={rememberMe}
                aria-label={t('auth.rememberMe')}
              >
                <span className="leading-none">{rememberMe ? '✓' : ''}</span>
              </button>
              <span>{t('auth.rememberMe')}</span>
            </div>

            <div className="text-sm sm:text-right">
              <button
                type="button"
                onClick={() => setShowForgotModal(true)}
                className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] focus:outline-none"
              >
                {t('auth.forgotPassword')}
              </button>
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={submitStatus === 'loading'}
              className={`group relative flex w-full justify-center overflow-hidden rounded-[18px] border border-transparent px-4 py-4 text-sm font-bold text-[var(--text-on-accent)] shadow-[var(--shadow-card)] transition-all duration-200 ${submitStatus === 'loading' ? 'bg-[var(--accent-soft)]' : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-hover)]'} focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
            >
              <span
                className="absolute inset-0"
                style={{ backgroundImage: 'var(--accent-sheen)' }}
              />
              <span className="relative">
                {submitStatus === 'loading' ? t('common.loading') : t('auth.login')}
              </span>
            </button>

            {isDev && (
              <>
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[var(--border-subtle)]"></div>
                  </div>
                  <div className="relative flex justify-center text-sm">
                    <span className="px-2 bg-[var(--bg-surface)] text-[var(--text-secondary)]"></span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDemoLogin}
                  className="flex w-full justify-center rounded-[18px] border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-4 py-4 text-sm font-bold text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--bg-hover)] hover:shadow-[var(--shadow-hover)]"
                >
                  {t('auth.guestAccess')}
                </button>

                <button
                  type="button"
                  onClick={handleFillTestCredentials}
                  className="mt-3 flex w-full justify-center rounded-[18px] border border-dashed border-[var(--glass-border)] bg-transparent px-4 py-3 text-xs font-medium text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]"
                >
                  {t('auth.testCredentials', 'Credenziali di test')}
                </button>
              </>
            )}
          </div>
        </form>
      ) : (
        <form className="mt-6 space-y-6" onSubmit={handleVerifyTwoFactor} noValidate>
          <div className="rounded-[20px] border border-[var(--glass-border)] bg-[var(--bg-elevated)]/70 p-5 shadow-[var(--shadow-sm)]">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              Autenticazione a due fattori
            </h3>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {twoFactorChallenge.method === 'email'
                ? `Inserisci il codice inviato a ${twoFactorChallenge.maskedEmail || 'la tua email'}.`
                : "Inserisci il codice dell'app authenticator oppure un backup code."}
            </p>
          </div>

          <div>
            <input
              type="text"
              name="twoFactorCode"
              value={twoFactorCode}
              onChange={(e) => setTwoFactorCode(e.target.value.trim())}
              className={inputClassName}
              style={AUTH_FIELD_STYLE}
              placeholder={
                twoFactorChallenge.method === 'email'
                  ? 'Codice ricevuto'
                  : 'Codice 2FA o backup code'
              }
              aria-label="Codice autenticazione a due fattori"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              disabled={submitStatus === 'loading'}
            />
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="submit"
              disabled={submitStatus === 'loading' || !String(twoFactorCode || '').trim()}
              className={`group relative flex w-full justify-center overflow-hidden rounded-[18px] border border-transparent px-4 py-4 text-sm font-bold text-[var(--text-on-accent)] shadow-[var(--shadow-card)] transition-all duration-200 ${submitStatus === 'loading' ? 'bg-[var(--accent-soft)]' : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-hover)]'} focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
            >
              <span
                className="absolute inset-0"
                style={{ backgroundImage: 'var(--accent-sheen)' }}
              />
              <span className="relative">
                {submitStatus === 'loading' ? t('common.loading') : 'Verifica e accedi'}
              </span>
            </button>

            {twoFactorChallenge.method === 'email' && (
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={submitStatus === 'loading'}
                className="flex w-full justify-center rounded-[18px] border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-4 py-4 text-sm font-bold text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--bg-hover)] hover:shadow-[var(--shadow-hover)]"
              >
                Invia di nuovo il codice
              </button>
            )}

            <button
              type="button"
              onClick={handleBackToCredentials}
              disabled={submitStatus === 'loading'}
              className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Torna alle credenziali
            </button>
          </div>
        </form>
      )}

      <ForgotPasswordModal isOpen={showForgotModal} onClose={() => setShowForgotModal(false)} />
    </>
  );
};

export default LoginPage;
