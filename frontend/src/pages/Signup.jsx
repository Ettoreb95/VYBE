import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi';
import { checkUsernameAvailability } from '../api/userApi';
import { resetAuthStatus } from '../redux/userSlice';
import { useLanguage } from '../contexts/LanguageContext';
import { countries } from '../data/countries';
import { config } from '../config';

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

const PASSWORD_INPUT_STYLE = {
  height: '100%',
  boxSizing: 'border-box',
};

const BIRTH_DATE_FORMATS = {
  it: 'dd/mm/yyyy',
  en: 'dd/mm/yyyy',
  de: 'dd.mm.yyyy',
  fr: 'dd/mm/yyyy',
  es: 'dd/mm/yyyy',
  'pt-BR': 'dd/mm/yyyy',
  ru: 'dd.mm.yyyy',
  tr: 'dd.mm.yyyy',
  ja: 'yyyy/mm/dd',
  ar: 'dd/mm/yyyy',
  'zh-CN': 'yyyy/mm/dd',
};

const DEFAULT_BIRTH_DATE_FORMAT = 'dd/mm/yyyy';

const getBirthDateFormat = (language) => BIRTH_DATE_FORMATS[language] || DEFAULT_BIRTH_DATE_FORMAT;

const getBirthDateSeparator = (format) => (format.includes('.') ? '.' : '/');

const getBirthDateParts = (format) => format.split(getBirthDateSeparator(format));

const sanitizeBirthDateInput = (value, format) => {
  const digits = String(value || '')
    .replace(/\D/g, '')
    .slice(0, 8);
  const parts = getBirthDateParts(format);
  const separator = getBirthDateSeparator(format);
  const lengths = parts.map((part) => part.length);
  let cursor = 0;

  return lengths
    .map((length) => {
      const chunk = digits.slice(cursor, cursor + length);
      cursor += chunk.length;
      return chunk;
    })
    .filter(Boolean)
    .join(separator);
};

const buildIsoDate = (year, month, day) =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const parseBirthDateInput = (value, format) => {
  const normalized = String(value || '').trim();
  if (!normalized) {
    return { iso: '', complete: false, valid: false, error: 'Data di nascita obbligatoria' };
  }

  const separator = getBirthDateSeparator(format);
  const escapedSeparator = separator === '.' ? '\\.' : separator;
  const pattern =
    format === 'yyyy/mm/dd'
      ? new RegExp(`^(\\d{4})${escapedSeparator}(\\d{2})${escapedSeparator}(\\d{2})$`)
      : new RegExp(`^(\\d{2})${escapedSeparator}(\\d{2})${escapedSeparator}(\\d{4})$`);
  const match = normalized.match(pattern);

  if (!match) {
    return {
      iso: '',
      complete: normalized.replace(/\D/g, '').length === 8,
      valid: false,
      error: `Usa il formato ${format}`,
    };
  }

  const year = Number(format === 'yyyy/mm/dd' ? match[1] : match[3]);
  const month = Number(format === 'yyyy/mm/dd' ? match[2] : match[2]);
  const day = Number(format === 'yyyy/mm/dd' ? match[3] : match[1]);

  if (day < 1 || day > 31 || month < 1 || month > 12 || String(year).length !== 4) {
    return { iso: '', complete: true, valid: false, error: 'Data di nascita non valida' };
  }

  const candidate = new Date(year, month - 1, day);
  const isValidCalendarDate =
    candidate.getFullYear() === year &&
    candidate.getMonth() === month - 1 &&
    candidate.getDate() === day;

  if (!isValidCalendarDate) {
    return { iso: '', complete: true, valid: false, error: 'Data di nascita non valida' };
  }

  return { iso: buildIsoDate(year, month, day), complete: true, valid: true, error: '' };
};

const formatBirthDateForDisplay = (isoDate, format) => {
  if (!isoDate || typeof isoDate !== 'string') return '';
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return '';
  const separator = getBirthDateSeparator(format);
  return format === 'yyyy/mm/dd'
    ? [year, month, day].join(separator)
    : [day, month, year].join(separator);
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

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';
const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

// Carica lo script Turnstile una sola volta per l'intera pagina.
const loadTurnstileScript = () => {
  if (typeof document === 'undefined') return Promise.resolve(null);
  if (window.turnstile) return Promise.resolve(window.turnstile);

  return new Promise((resolve, reject) => {
    const existing = document.getElementById(TURNSTILE_SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile || null), { once: true });
      existing.addEventListener('error', () => reject(new Error('turnstile_load_failed')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.turnstile || null);
    script.onerror = () => reject(new Error('turnstile_load_failed'));
    document.head.appendChild(script);
  });
};

const TurnstileWidget = ({ siteKey, onToken }) => {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);

  useEffect(() => {
    if (!siteKey) return undefined;
    let cancelled = false;

    loadTurnstileScript()
      .then((turnstile) => {
        if (cancelled || !turnstile || !containerRef.current || widgetIdRef.current !== null)
          return;
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          callback: (token) => onToken(token || ''),
          'expired-callback': () => onToken(''),
          'error-callback': () => onToken(''),
        });
      })
      .catch(() => onToken(''));

    return () => {
      cancelled = true;
    };
  }, [siteKey, onToken]);

  if (!siteKey) return null;
  return (
    <div
      ref={containerRef}
      className="flex justify-center"
      data-testid="turnstile-widget"
      aria-label="Verifica anti-bot"
    />
  );
};

TurnstileWidget.propTypes = {
  siteKey: PropTypes.string,
  onToken: PropTypes.func.isRequired,
};

const Signup = () => {
  const { t, language } = useLanguage();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentUser, authStatus } = useSelector((state) => state.user);
  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [birthDateInput, setBirthDateInput] = useState('');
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
  // Anti-bot: honeypot (invisibile agli utenti) e timestamp di apertura form.
  const [honeypot, setHoneypot] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const formStartedAtRef = useRef(Date.now());
  const previousLanguageRef = useRef(language);

  const handleTurnstileToken = useCallback((token) => setTurnstileToken(token || ''), []);

  const handleEnterToNextField = (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    e.preventDefault();
    const form = e.currentTarget?.form || e.currentTarget?.closest?.('form');
    if (!form) return;
    const fields = Array.from(form.querySelectorAll('input, textarea, select')).filter((el) => {
      if (!el || el.disabled) return false;
      if (el.getAttribute('tabindex') === '-1') return false;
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

  const birthDateFormat = useMemo(() => getBirthDateFormat(language), [language]);

  const clearFieldError = useCallback((field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const validateBirthDateInput = useCallback(
    (value, format = birthDateFormat) => {
      const parsed = parseBirthDateInput(value, format);
      if (!parsed.iso) {
        return parsed.complete
          ? parsed
          : { ...parsed, error: parsed.error || `Usa il formato ${format}` };
      }

      if (parsed.iso < minBirthDate || parsed.iso > maxBirthDate) {
        return {
          iso: parsed.iso,
          complete: true,
          valid: false,
          error: 'Data di nascita non valida',
        };
      }

      return parsed;
    },
    [birthDateFormat, maxBirthDate, minBirthDate],
  );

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

  const normalizeUsernamePart = useCallback((value) => {
    if (!value || typeof value !== 'string') return '';
    return value
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_]+/g, '');
  }, []);

  const generateUsernameCandidates = useCallback(
    (firstName, lastName) => {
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
    },
    [normalizeUsernamePart],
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

  useEffect(() => {
    const previousLanguage = previousLanguageRef.current;
    if (previousLanguage === language) return;

    const previousFormat = getBirthDateFormat(previousLanguage);
    const reformattedFromIso = formatBirthDateForDisplay(birthDate, birthDateFormat);

    if (birthDate) {
      setBirthDateInput(reformattedFromIso);
      clearFieldError('birthDate');
    } else if (birthDateInput) {
      const parsed = parseBirthDateInput(birthDateInput, previousFormat);
      if (parsed.valid && parsed.iso) {
        setBirthDate(parsed.iso);
        setBirthDateInput(formatBirthDateForDisplay(parsed.iso, birthDateFormat));
        clearFieldError('birthDate');
      }
    }

    previousLanguageRef.current = language;
  }, [birthDate, birthDateFormat, birthDateInput, clearFieldError, language]);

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
  }, [generateUsernameCandidates, name, surname, username, usernameTouched]);

  const validate = () => {
    const next = {};
    const n = name.trim();
    const s = surname.trim();
    const u = username.trim();
    const e = email.trim();
    if (!n) next.name = t('auth.validation.required');
    if (!s) next.surname = t('auth.validation.required');
    const parsedBirthDate = validateBirthDateInput(birthDateInput);
    const isoBirthDate = parsedBirthDate.valid ? parsedBirthDate.iso : birthDate;
    const ageFromDob = calculateAgeFromBirthDate(isoBirthDate);
    if (!birthDateInput) next.birthDate = t('auth.validation.required');
    else if (!parsedBirthDate.valid) next.birthDate = parsedBirthDate.error;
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

    if (config.turnstileSiteKey && !turnstileToken) {
      setErrorMessage('Completa la verifica anti-bot per continuare.');
      return;
    }

    const parsedBirthDate = validateBirthDateInput(birthDateInput);
    if (!parsedBirthDate.valid || !parsedBirthDate.iso) return;

    if (parsedBirthDate.iso !== birthDate) {
      setBirthDate(parsedBirthDate.iso);
    }

    const ageFromDob = calculateAgeFromBirthDate(parsedBirthDate.iso);
    if (ageFromDob === null) return;

    try {
      await authApi.signup({
        name: name.trim(),
        surname: surname.trim(),
        birthDate: parsedBirthDate.iso,
        age: ageFromDob,
        country,
        sex,
        username: username.trim(),
        email: email.trim(),
        password,
        hp: honeypot,
        formStartedAt: formStartedAtRef.current,
        ...(turnstileToken ? { turnstileToken } : {}),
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

  const blockPasswordExport = (e) => {
    e.preventDefault();
  };

  return (
    <>
      <div className="space-y-5">
        <div className="glass-surface px-4 py-4 sm:px-5">
          <div className="min-w-0 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--text-muted)]">
              Crea il tuo account
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.05em] text-[var(--text-primary)]">
              {t('auth.signup')}
            </h2>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-center text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Registrazione guidata
          </p>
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
      </div>

      {(errorMessage || authStatus === 'failed') && (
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
              <p className="text-sm text-[var(--error)]">{errorMessage || t('common.error')}</p>
            </div>
          </div>
        </div>
      )}

      <form className="mt-6 space-y-6" onSubmit={onSubmit} noValidate>
        {/* Honeypot: invisibile agli utenti reali, i bot tendono a compilarlo. */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '-9999px',
            width: '1px',
            height: '1px',
            overflow: 'hidden',
          }}
        >
          <label htmlFor="signup-website">Website</label>
          <input
            id="signup-website"
            name="website"
            type="text"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>
        <div className="space-y-4">
          <div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={handleEnterToNextField}
              className={`${inputClassName} ${fieldErrors.name ? 'border-[var(--error)]' : ''}`}
              style={AUTH_FIELD_STYLE}
              placeholder={t('profileForm.name')}
              aria-label={t('profileForm.name')}
              autoComplete="given-name"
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
            <input
              type="text"
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
              onKeyDown={handleEnterToNextField}
              className={`${inputClassName} ${fieldErrors.surname ? 'border-[var(--error)]' : ''}`}
              style={AUTH_FIELD_STYLE}
              placeholder={t('profileForm.surname')}
              aria-label={t('profileForm.surname')}
              autoComplete="family-name"
              autoCapitalize="words"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
            />
            {fieldErrors.surname && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.surname}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <input
                type="text"
                inputMode="numeric"
                value={birthDateInput}
                onChange={(e) => {
                  const nextValue = sanitizeBirthDateInput(e.target.value, birthDateFormat);
                  setBirthDateInput(nextValue);

                  if (!nextValue) {
                    setBirthDate('');
                    clearFieldError('birthDate');
                    return;
                  }

                  const parsed = validateBirthDateInput(nextValue);
                  if (parsed.valid && parsed.iso) {
                    setBirthDate(parsed.iso);
                    clearFieldError('birthDate');
                    return;
                  }

                  if (parsed.complete) {
                    setBirthDate('');
                    setFieldErrors((prev) => ({ ...prev, birthDate: parsed.error }));
                    return;
                  }

                  setBirthDate('');
                  clearFieldError('birthDate');
                }}
                onKeyDown={handleEnterToNextField}
                className={`${inputClassName} ${fieldErrors.birthDate ? 'border-[var(--error)]' : ''}`}
                style={AUTH_FIELD_STYLE}
                placeholder={birthDateFormat}
                aria-label={t('profileForm.birthDate')}
                autoComplete="bday"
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
                style={AUTH_FIELD_STYLE}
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
              style={AUTH_FIELD_STYLE}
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
            <input
              type="text"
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
              style={AUTH_FIELD_STYLE}
              placeholder={t('auth.username')}
              aria-label={t('auth.username')}
              autoComplete="username"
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
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.username;
                        return next;
                      });
                    }}
                    className="rounded-[16px] border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-all hover:-translate-y-0.5 hover:bg-[var(--bg-hover)]"
                    disabled={authStatus === 'loading'}
                  >
                    {sugg}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={handleEnterToNextField}
              className={`${inputClassName} ${fieldErrors.email ? 'border-[var(--error)]' : ''}`}
              style={AUTH_FIELD_STYLE}
              placeholder={t('auth.email')}
              aria-label={t('auth.email')}
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={authStatus === 'loading'}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <div
              className={`${passwordFieldWrapperClassName} ${fieldErrors.password ? 'border-[var(--error)] focus-within:border-[var(--error)] focus-within:ring-[var(--error-soft)]' : ''}`}
              style={AUTH_FIELD_STYLE}
            >
              <input
                type={passwordVisible ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={handleEnterToNextField}
                className={passwordInputClassName}
                style={PASSWORD_INPUT_STYLE}
                placeholder={t('auth.password')}
                aria-label={t('auth.password')}
                autoComplete="new-password"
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
                style={EYE_BUTTON_STYLE}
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
            {fieldErrors.password && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.password}</p>
            )}
          </div>

          <div>
            <div
              className={`${passwordFieldWrapperClassName} ${fieldErrors.confirmPassword ? 'border-[var(--error)] focus-within:border-[var(--error)] focus-within:ring-[var(--error-soft)]' : ''}`}
              style={AUTH_FIELD_STYLE}
            >
              <input
                type={confirmVisible ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={handleEnterToNextField}
                className={passwordInputClassName}
                style={PASSWORD_INPUT_STYLE}
                placeholder={t('auth.confirm_password')}
                aria-label={t('auth.confirm_password')}
                autoComplete="new-password"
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
                onClick={() => setConfirmVisible((v) => !v)}
                className={passwordToggleClassName}
                style={EYE_BUTTON_STYLE}
                aria-label={confirmVisible ? t('common.hide') : t('common.show')}
                title={confirmVisible ? t('common.hide') : t('common.show')}
                disabled={authStatus === 'loading'}
              >
                {confirmVisible ? <EyeClosedIcon /> : <EyeOpenIcon />}
                <span className="sr-only">
                  {confirmVisible ? t('common.hide') : t('common.show')}
                </span>
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-sm text-[var(--error)]">{fieldErrors.confirmPassword}</p>
            )}
          </div>
        </div>

        <TurnstileWidget siteKey={config.turnstileSiteKey} onToken={handleTurnstileToken} />

        <div>
          <button
            type="submit"
            disabled={authStatus === 'loading'}
            className={`group relative flex w-full justify-center overflow-hidden rounded-[18px] border border-transparent px-4 py-4 text-sm font-bold text-[var(--text-on-accent)] shadow-[var(--shadow-card)] transition-all duration-200 ${authStatus === 'loading' ? 'bg-[var(--accent-soft)] cursor-not-allowed' : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-hover)]'} focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
          >
            <span className="absolute inset-0" style={{ backgroundImage: 'var(--accent-sheen)' }} />
            <span className="relative">
              {authStatus === 'loading' ? t('common.loading') : t('auth.signup')}
            </span>
          </button>
        </div>
      </form>
    </>
  );
};

export default Signup;
