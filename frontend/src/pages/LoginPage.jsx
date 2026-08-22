import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginUser, resetAuthStatus, setCurrentUser } from '../redux/userSlice';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import { useLanguage } from '../contexts/LanguageContext';

const EyeOpenIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={2}
    stroke="currentColor"
    className="h-5 w-5"
    aria-hidden="true"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
    />
    <circle cx="12" cy="12" r="2.25" fill="currentColor" stroke="none" />
  </svg>
);

const EyeClosedIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={2}
    stroke="currentColor"
    className="h-5 w-5"
    aria-hidden="true"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
    />
    <circle cx="12" cy="12" r="2.25" fill="currentColor" stroke="none" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4l16 16" />
  </svg>
);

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

  const passwordFieldWrapperClassName = useMemo(
    () =>
      'flex w-full items-center rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-sm transition-colors duration-200 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent-soft)]',
    [],
  );

  const passwordToggleClassName = useMemo(
    () =>
      'mr-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent)] shadow-[0_4px_14px_rgba(0,0,0,0.16)] transition-all duration-200 hover:scale-105 hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] disabled:cursor-not-allowed disabled:opacity-70',
    [],
  );

  const passwordInputClassName = useMemo(
    () =>
      'min-w-0 flex-1 appearance-none border-0 bg-transparent px-3 py-3 text-[var(--text-primary)] placeholder-[var(--text-secondary)] leading-tight focus:outline-none focus:ring-0 sm:text-sm',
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

  return (
    <>
      <div className="space-y-2">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
          Bentornato
        </p>
        <h2 className="text-center text-3xl font-extrabold text-[var(--text-primary)]">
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
              placeholder={t('auth.email')}
              aria-label={t('auth.email')}
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
            />
          </div>

          <div className={passwordFieldWrapperClassName}>
            <input
              type={passwordVisible ? 'text' : 'password'}
              name="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={handleEnterToNextField}
              className={passwordInputClassName}
              placeholder={t('auth.password')}
              aria-label={t('auth.password')}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
              onCopy={blockPasswordExport}
              onCut={blockPasswordExport}
              onDragStart={blockPasswordExport}
            />
            <button
              type="button"
              onClick={() => setPasswordVisible((v) => !v)}
              className={passwordToggleClassName}
              aria-label={passwordVisible ? t('common.hide') : t('common.show')}
              title={passwordVisible ? t('common.hide') : t('common.show')}
              disabled={authStatus === 'loading'}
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
              className="w-5 h-5 inline-flex items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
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
