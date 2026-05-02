import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi';
import { resetAuthStatus } from '../redux/userSlice';
import { useLanguage } from '../contexts/LanguageContext';

const Signup = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentUser, authStatus } = useSelector((state) => state.user);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const inputClassName = useMemo(
    () =>
      'appearance-none block w-full px-3 py-3 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200 resize-none leading-tight',
    [],
  );

  useEffect(() => {
    if (currentUser) {
      navigate('/', { replace: true });
    }
  }, [currentUser, navigate]);

  useEffect(() => {
    return () => {
      dispatch(resetAuthStatus());
    };
  }, [dispatch]);

  const validate = () => {
    const next = {};
    const u = username.trim();
    const e = email.trim();
    if (!u) next.username = t('auth.validation.required');
    if (!e) next.email = t('auth.validation.required');
    if (!password) next.password = t('auth.validation.required');
    if (!confirmPassword) next.confirmPassword = t('auth.validation.required');
    if (password && confirmPassword && password !== confirmPassword) {
      next.confirmPassword = t('auth.validation.password_match');
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    if (!validate()) return;

    try {
      await authApi.signup({
        username: username.trim(),
        email: email.trim(),
        password,
      });

      // Reindirizza alla pagina di verifica email
      navigate('/verify-email', { state: { email: email.trim() } });
    } catch (err) {
      const apiError = err?.response?.data;
      const field = apiError?.field;
      if (field) {
        setFieldErrors((prev) => ({ ...prev, [field]: apiError?.message || t('common.error') }));
        return;
      }
      setErrorMessage(apiError?.message || t('common.error'));
    }
  };

  return (
    <>
      <div className="flex justify-center mb-6">
        <span className="text-3xl font-extrabold tracking-wider text-[var(--accent)]">VYBE</span>
      </div>

      <div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-[var(--text-primary)]">
          {t('auth.signup')}
        </h2>
        <p className="mt-2 text-center text-sm text-[var(--text-secondary)]">
          {t('auth.hasAccount')}{' '}
          <Link
            to="/login"
            className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]"
          >
            {t('auth.login')}
          </Link>
        </p>
      </div>

      {(errorMessage || authStatus === 'failed') && (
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
              <p className="text-sm text-[var(--error)]">{errorMessage || t('common.error')}</p>
            </div>
          </div>
        </div>
      )}

      <form className="mt-8 space-y-6" onSubmit={onSubmit} noValidate>
        <div className="space-y-4">
          <div>
            <textarea
              rows={1}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={`${inputClassName} ${fieldErrors.username ? 'border-[var(--error)]' : ''}`}
              placeholder={t('auth.username')}
              aria-label={t('auth.username')}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
            />
            {fieldErrors.username && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.username}</p>
            )}
          </div>

          <div>
            <textarea
              rows={1}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${inputClassName} ${fieldErrors.email ? 'border-[var(--error)]' : ''}`}
              placeholder={t('auth.email')}
              aria-label={t('auth.email')}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.email}</p>
            )}
          </div>

          <div className="relative">
            <textarea
              rows={1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputClassName} pr-10 ${fieldErrors.password ? 'border-[var(--error)]' : ''}`}
              placeholder={t('auth.password')}
              aria-label={t('auth.password')}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
              style={passwordVisible ? undefined : { WebkitTextSecurity: 'disc' }}
            />
            <button
              type="button"
              onClick={() => setPasswordVisible((v) => !v)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
              aria-label={passwordVisible ? t('common.hide') : t('common.show')}
            >
              {passwordVisible ? 'Hide' : 'Show'}
            </button>
            {fieldErrors.password && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.password}</p>
            )}
          </div>

          <div className="relative">
            <textarea
              rows={1}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`${inputClassName} pr-10 ${fieldErrors.confirmPassword ? 'border-[var(--error)]' : ''}`}
              placeholder={t('auth.confirmPassword')}
              aria-label={t('auth.confirmPassword')}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
              style={confirmVisible ? undefined : { WebkitTextSecurity: 'disc' }}
            />
            <button
              type="button"
              onClick={() => setConfirmVisible((v) => !v)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
              aria-label={confirmVisible ? t('common.hide') : t('common.show')}
            >
              {confirmVisible ? 'Hide' : 'Show'}
            </button>
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.confirmPassword}</p>
            )}
          </div>
        </div>

        <div>
          <button
            type="submit"
            disabled={authStatus === 'loading'}
            className={`group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white shadow-[var(--shadow-sm)] transition-all duration-200 ${authStatus === 'loading' ? 'bg-[var(--accent-soft)] cursor-not-allowed' : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'} focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
          >
            {authStatus === 'loading' ? t('common.loading') : t('auth.signup')}
          </button>
        </div>
      </form>
    </>
  );
};

export default Signup;
