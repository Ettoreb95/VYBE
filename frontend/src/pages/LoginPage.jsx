import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginUser, resetAuthStatus, setCurrentUser } from '../redux/userSlice';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import { useLanguage } from '../contexts/LanguageContext';
import { config } from '../config';

const LoginPage = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, authStatus, authError } = useSelector((state) => state.user);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [localErrorKey, setLocalErrorKey] = useState('');

  const isDev = import.meta.env.DEV;
  const oauthBase = useMemo(() => String(config.serverUrl || '/api/v1').replace(/\/+$/, ''), []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const oauthError = params.get('oauthError');
    if (!oauthError) return;
    const mapped = {
      email_missing: 'Email non disponibile dal provider. Riprova o usa login con email.',
      account_banned: 'Account bannato. Contatta il supporto.',
      provider_not_supported: 'Provider non supportato.',
      provider_id_missing: 'Login social non riuscito. Riprova.',
      oauth_failed: 'Login social non riuscito. Riprova.',
      user_not_found: 'Login social non riuscito. Riprova.',
    };
    setLocalErrorKey('');
    const msg = mapped[oauthError] || 'Login social non riuscito. Riprova.';
    dispatch(resetAuthStatus());
    navigate('/login', { replace: true, state: location.state });
    setTimeout(() => {
      setLocalErrorKey(msg);
    }, 0);
  }, [location.search, dispatch, navigate, location.state]);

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
      'appearance-none block w-full px-3 py-3 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200 resize-none leading-tight',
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
    setLocalErrorKey('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setLocalErrorKey('auth.validation.required');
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
    dispatch(loginUser({ email: trimmedEmail, password, rememberMe }));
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

  return (
    <>
      <div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-[var(--text-primary)]">
          {t('auth.login')}
        </h2>
        <p className="mt-2 text-center text-sm text-[var(--text-secondary)]">
          {t('auth.noAccount')}{' '}
          <Link
            to="/signup"
            className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]"
          >
            {t('auth.signup')}
          </Link>
        </p>
      </div>

      {(authStatus === 'failed' || localErrorKey) && (
        <div className="bg-[var(--error-soft)] border-l-4 border-[var(--error)] p-4 mb-4 mt-4 rounded-r-[var(--radius-md)]">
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
              <p className="text-sm text-[var(--error)]">
                {localErrorKey
                  ? localErrorKey.startsWith('auth.')
                    ? t(localErrorKey)
                    : localErrorKey
                  : authError?.message || t('common.error')}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 space-y-3">
        <button
          type="button"
          disabled={authStatus === 'loading'}
          onClick={() => {
            window.location.href = `${oauthBase}/auth/google`;
          }}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-[var(--border-subtle)] text-sm font-bold rounded-[var(--radius-md)] text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] shadow-[var(--shadow-sm)] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.7 1.22 9.2 3.6l6.9-6.9C35.9 2.2 30.4 0 24 0 14.6 0 6.4 5.4 2.5 13.2l8.1 6.3C12.5 13.1 17.8 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.1 24.5c0-1.6-.1-2.8-.4-4.1H24v7.8h12.6c-.3 2-1.9 5.1-5.4 7.1l8.3 6.4c4.9-4.5 7.6-11.1 7.6-19.2z"
            />
            <path
              fill="#FBBC05"
              d="M10.6 28.1c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-8.1-6.3C.9 15.6 0 19.7 0 23.5s.9 7.9 2.5 11.2l8.1-6.6z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.4 0 11.8-2.1 15.7-5.7l-8.3-6.4c-2.2 1.5-5.1 2.6-7.4 2.6-6.2 0-11.5-3.6-13.4-8.7l-8.1 6.3C6.4 42.6 14.6 48 24 48z"
            />
          </svg>
          Continua con Google
        </button>
        <button
          type="button"
          disabled={authStatus === 'loading'}
          onClick={() => {
            window.location.href = `${oauthBase}/auth/github`;
          }}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-[var(--border-subtle)] text-sm font-bold rounded-[var(--radius-md)] text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] shadow-[var(--shadow-sm)] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12 .5a11.5 11.5 0 00-3.64 22.42c.58.11.8-.25.8-.56v-2.02c-3.25.7-3.93-1.39-3.93-1.39-.53-1.35-1.3-1.71-1.3-1.71-1.06-.72.08-.71.08-.71 1.17.08 1.79 1.2 1.79 1.2 1.04 1.78 2.73 1.27 3.4.97.1-.75.4-1.27.73-1.56-2.6-.3-5.34-1.3-5.34-5.78 0-1.28.46-2.33 1.2-3.15-.12-.3-.52-1.5.12-3.13 0 0 .98-.31 3.2 1.2a11.1 11.1 0 015.82 0c2.22-1.51 3.2-1.2 3.2-1.2.64 1.63.24 2.83.12 3.13.75.82 1.2 1.87 1.2 3.15 0 4.49-2.75 5.48-5.37 5.77.41.36.78 1.07.78 2.16v3.2c0 .31.21.68.81.56A11.5 11.5 0 0012 .5z"
            />
          </svg>
          Continua con GitHub
        </button>
      </div>

      <form className="mt-8 space-y-6" onSubmit={handleSubmit} noValidate>
        <div className="space-y-4">
          <div>
            <input
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={handleEnterToNextField}
              className={inputClassName}
              placeholder={t('auth.email')}
              aria-label={t('auth.email')}
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
            />
          </div>

          <div className="relative">
            <input
              type={passwordVisible ? 'text' : 'password'}
              name="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={handleEnterToNextField}
              className={`${inputClassName} pr-10`}
              placeholder={t('auth.password')}
              aria-label={t('auth.password')}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
            />
            <button
              type="button"
              onClick={() => setPasswordVisible((v) => !v)}
              className="absolute inset-y-0 right-0 px-3 flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none"
              aria-label={passwordVisible ? t('common.hide') : t('common.show')}
            >
              {passwordVisible ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-5 h-5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
                  />
                </svg>
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-5 h-5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
            <button
              type="button"
              onClick={() => setRememberMe((v) => !v)}
              className="w-5 h-5 inline-flex items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
              aria-pressed={rememberMe}
              aria-label={t('auth.rememberMe')}
            >
              <span className="leading-none">{rememberMe ? '✓' : ''}</span>
            </button>
            <span>{t('auth.rememberMe')}</span>
          </div>

          <div className="text-sm">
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
            disabled={authStatus === 'loading'}
            className={`group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white shadow-[var(--shadow-sm)] transition-all duration-200 ${authStatus === 'loading' ? 'bg-[var(--accent-soft)]' : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'} focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
          >
            {authStatus === 'loading' ? t('common.loading') : t('auth.login')}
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
                className="w-full flex justify-center py-3 px-4 border border-[var(--border-subtle)] text-sm font-bold rounded-[var(--radius-md)] text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] shadow-[var(--shadow-sm)] transition-all duration-200"
              >
                {t('auth.guestAccess')}
              </button>
            </>
          )}
        </div>
      </form>

      <ForgotPasswordModal isOpen={showForgotModal} onClose={() => setShowForgotModal(false)} />
    </>
  );
};

export default LoginPage;
