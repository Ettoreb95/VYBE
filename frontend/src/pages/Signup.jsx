import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi';
import { checkUsernameAvailability } from '../api/userApi';
import { resetAuthStatus } from '../redux/userSlice';
import { useLanguage } from '../contexts/LanguageContext';
import { countries } from '../data/countries';
import { config } from '../config';

const Signup = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentUser, authStatus } = useSelector((state) => state.user);
  const oauthBase = useMemo(() => String(config.serverUrl || '/api/v1').replace(/\/+$/, ''), []);

  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [country, setCountry] = useState('IT');
  const [sex, setSex] = useState('O');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [usernameSuggestions, setUsernameSuggestions] = useState([]);
  const [isSuggestingUsernames, setIsSuggestingUsernames] = useState(false);
  const [usernameSuggestError, setUsernameSuggestError] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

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

  const maxBirthDate = useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().slice(0, 10);
  }, []);

  const minBirthDate = useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 120);
    return d.toISOString().slice(0, 10);
  }, []);

  const calculateAgeFromBirthDate = (isoDate) => {
    if (!isoDate || typeof isoDate !== 'string') return null;
    const parts = isoDate.split('-');
    if (parts.length !== 3) return null;
    const [y, m, d] = parts.map((p) => Number(p));
    if (!y || !m || !d) return null;
    const born = new Date(y, m - 1, d);
    if (Number.isNaN(born.getTime())) return null;

    const now = new Date();
    let age = now.getFullYear() - born.getFullYear();
    const monthDiff = now.getMonth() - born.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < born.getDate())) {
      age -= 1;
    }
    return age;
  };

  const normalizeUsernamePart = (value) => {
    if (!value || typeof value !== 'string') return '';
    return value
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_]+/g, '');
  };

  const generateUsernameCandidates = (firstName, lastName) => {
    const first = normalizeUsernamePart(firstName);
    const last = normalizeUsernamePart(lastName);
    if (!first || !last) return [];
    const firstInitial = first.slice(0, 1);
    const lastInitial = last.slice(0, 1);
    const base = [
      `${first}${last}`,
      `${first}_${last}`,
      `${first}${lastInitial}`,
      `${firstInitial}${last}`,
      `${firstInitial}_${last}`,
      `${first}_${lastInitial}`,
    ]
      .map((s) => s.slice(0, 30))
      .filter((s) => /^[a-z0-9_]{3,30}$/.test(s));

    return Array.from(new Set(base));
  };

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

  useEffect(() => {
    if (usernameTouched) return;
    const n = name.trim();
    const s = surname.trim();
    if (n.length < 2 || s.length < 2) {
      setUsernameSuggestions([]);
      setUsernameSuggestError('');
      setIsSuggestingUsernames(false);
      return;
    }

    const handle = setTimeout(async () => {
      try {
        setIsSuggestingUsernames(true);
        setUsernameSuggestError('');
        const bases = generateUsernameCandidates(n, s);
        if (!bases.length) {
          setUsernameSuggestions([]);
          return;
        }

        const suggestions = [];
        for (const base of bases) {
          for (let i = 0; i < 100; i += 1) {
            if (suggestions.length >= 5) break;
            const candidate = i === 0 ? base : `${base}${i}`.slice(0, 30);
            if (!/^[a-z0-9_]{3,30}$/.test(candidate)) continue;
            const res = await checkUsernameAvailability(candidate);
            if (res?.available) {
              suggestions.push(candidate);
              break;
            }
          }
          if (suggestions.length >= 5) break;
        }

        setUsernameSuggestions(suggestions);
        if (!username && suggestions[0]) {
          setUsername(suggestions[0]);
        }
      } catch (_err) {
        setUsernameSuggestions([]);
        setUsernameSuggestError('Non riesco a verificare la disponibilità degli username.');
      } finally {
        setIsSuggestingUsernames(false);
      }
    }, 350);

    return () => clearTimeout(handle);
  }, [name, surname, usernameTouched]);

  const validate = () => {
    const next = {};
    const n = name.trim();
    const s = surname.trim();
    const u = username.trim();
    const e = email.trim();
    if (!n) next.name = t('auth.validation.required');
    if (!s) next.surname = t('auth.validation.required');
    const ageFromDob = calculateAgeFromBirthDate(birthDate);
    if (!birthDate) next.birthDate = t('auth.validation.required');
    else if (ageFromDob === null) next.birthDate = 'Data di nascita non valida';
    else if (ageFromDob < 18) next.birthDate = 'Devi avere almeno 18 anni per iscriverti';
    else if (ageFromDob > 120) next.birthDate = 'Data di nascita non valida';
    if (!country) next.country = t('auth.validation.required');
    if (!sex) next.sex = t('auth.validation.required');
    if (!u) next.username = t('auth.validation.required');
    else if (!/^[A-Za-z0-9_]{3,30}$/.test(u)) {
      next.username =
        'Username deve essere tra 3 e 30 caratteri e contenere solo lettere, numeri e underscore';
    }
    if (!e) next.email = t('auth.validation.required');
    else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(e)) next.email = t('auth.validation.email_invalid');
    }
    if (!password) next.password = t('auth.validation.required');
    else {
      if (password.length < 8) next.password = 'La password deve avere almeno 8 caratteri';
      else if (!/[A-Z]/.test(password))
        next.password = 'La password deve contenere almeno una maiuscola';
      else if (!/\d/.test(password)) next.password = 'La password deve contenere almeno un numero';
      else if (!/[!@#$%^&*()_+[\]{};:'",.<>/?\\|`~-]/.test(password))
        next.password = 'La password deve contenere almeno un carattere speciale';
    }
    if (!confirmPassword) next.confirmPassword = t('auth.validation.required');
    if (password && confirmPassword && password !== confirmPassword) {
      next.confirmPassword = t('auth.validation.password_mismatch');
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    if (!validate()) return;
    const ageFromDob = calculateAgeFromBirthDate(birthDate);
    if (ageFromDob === null) return;

    try {
      await authApi.signup({
        name: name.trim(),
        surname: surname.trim(),
        age: ageFromDob,
        country,
        sex,
        username: username.trim(),
        email: email.trim(),
        password,
      });

      navigate('/confirm-pending', { state: { email: email.trim() } });
    } catch (err) {
      const apiError = err?.response?.data;
      const field = apiError?.field;
      if (field) {
        setFieldErrors((prev) => ({ ...prev, [field]: apiError?.message || t('common.error') }));
        return;
      }
      const list = apiError?.data?.errors || apiError?.errors;
      if (Array.isArray(list) && list.length > 0) {
        const next = {};
        for (const item of list) {
          const f = item?.field;
          const m = item?.message;
          if (!f || !m) continue;
          next[f] = m;
        }
        if (Object.keys(next).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...next }));
          return;
        }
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

      <form className="mt-8 space-y-6" onSubmit={onSubmit} noValidate>
        <div className="space-y-4">
          <div>
            <textarea
              rows={1}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={handleEnterToNextField}
              className={`${inputClassName} ${fieldErrors.name ? 'border-[var(--error)]' : ''}`}
              placeholder={t('profileForm.name')}
              aria-label={t('profileForm.name')}
              autoCapitalize="words"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
            />
            {fieldErrors.name && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <textarea
              rows={1}
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
              onKeyDown={handleEnterToNextField}
              className={`${inputClassName} ${fieldErrors.surname ? 'border-[var(--error)]' : ''}`}
              placeholder={t('profileForm.surname')}
              aria-label={t('profileForm.surname')}
              autoCapitalize="words"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
            />
            {fieldErrors.surname && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.surname}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className={`${inputClassName} ${fieldErrors.birthDate ? 'border-[var(--error)]' : ''}`}
                placeholder={t('profileForm.birthDate')}
                aria-label={t('profileForm.birthDate')}
                min={minBirthDate}
                max={maxBirthDate}
                disabled={authStatus === 'loading'}
              />
              {fieldErrors.birthDate && (
                <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.birthDate}</p>
              )}
            </div>

            <div>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value)}
                className={`${inputClassName} ${fieldErrors.sex ? 'border-[var(--error)]' : ''}`}
                disabled={authStatus === 'loading'}
                aria-label="Sesso"
              >
                <option value="M">Maschio</option>
                <option value="F">Femmina</option>
                <option value="O">Altro</option>
              </select>
              {fieldErrors.sex && (
                <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.sex}</p>
              )}
            </div>
          </div>

          <div>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className={`${inputClassName} ${fieldErrors.country ? 'border-[var(--error)]' : ''}`}
              disabled={authStatus === 'loading'}
              aria-label="Nazione"
            >
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
            {fieldErrors.country && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.country}</p>
            )}
          </div>

          <div>
            <textarea
              rows={1}
              value={username}
              onChange={(e) => {
                const v = e.target.value;
                setUsername(v);
                if (!v) {
                  setUsernameTouched(false);
                } else {
                  setUsernameTouched(true);
                }
                setUsernameSuggestions([]);
                setUsernameSuggestError('');
              }}
              onKeyDown={handleEnterToNextField}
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
            {!fieldErrors.username && (isSuggestingUsernames || usernameSuggestError) && (
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {isSuggestingUsernames ? 'Sto cercando username liberi...' : usernameSuggestError}
              </p>
            )}
            {!fieldErrors.username && !isSuggestingUsernames && usernameSuggestions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {usernameSuggestions.map((sugg) => (
                  <button
                    key={sugg}
                    type="button"
                    onClick={() => {
                      setUsername(sugg);
                      setUsernameTouched(true);
                      setUsernameSuggestError('');
                      setFieldErrors((prev) => ({ ...prev, username: undefined }));
                    }}
                    className="px-2 py-1 text-xs rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                    disabled={authStatus === 'loading'}
                  >
                    {sugg}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <textarea
              rows={1}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={handleEnterToNextField}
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
              onKeyDown={handleEnterToNextField}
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
              {passwordVisible ? t('common.hide') : t('common.show')}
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
              onKeyDown={handleEnterToNextField}
              className={`${inputClassName} pr-10 ${fieldErrors.confirmPassword ? 'border-[var(--error)]' : ''}`}
              placeholder={t('auth.confirm_password')}
              aria-label={t('auth.confirm_password')}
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
              {confirmVisible ? t('common.hide') : t('common.show')}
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
