import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import PropTypes from 'prop-types';
import { normalizeLanguage } from '../utils/normalizeLanguage';
import { config } from '../services';

export const supportedLanguages = [
  { code: 'it', flag: '🇮🇹', nativeLabel: 'Italiano', label: '🇮🇹 Italiano' },
  { code: 'en', flag: '🇬🇧', nativeLabel: 'English', label: '🇬🇧 English' },
  { code: 'de', flag: '🇩🇪', nativeLabel: 'Deutsch', label: '🇩🇪 Deutsch' },
  { code: 'fr', flag: '🇫🇷', nativeLabel: 'Français', label: '🇫🇷 Français' },
  { code: 'es', flag: '🇪🇸', nativeLabel: 'Español', label: '🇪🇸 Español' },
  { code: 'pt-BR', flag: '🇧🇷', nativeLabel: 'Português (Brasil)', label: '🇧🇷 Português (Brasil)' },
  { code: 'ru', flag: '🇷🇺', nativeLabel: 'Русский', label: '🇷🇺 Русский' },
  { code: 'tr', flag: '🇹🇷', nativeLabel: 'Türkçe', label: '🇹🇷 Türkçe' },
  { code: 'ja', flag: '🇯🇵', nativeLabel: '日本語', label: '🇯🇵 日本語' },
  { code: 'ar', flag: '🇸🇦', nativeLabel: 'العربية', label: '🇸🇦 العربية' },
  { code: 'zh-CN', flag: '🇨🇳', nativeLabel: '简体中文', label: '🇨🇳 简体中文' },
];

const DEFAULT_LANGUAGE = 'it';
const FALLBACK_LANGUAGE = 'en';
const LANGUAGE_COOKIE_NAME = 'vybe_lang';

const SUPPORTED_LANGUAGE_SET = new Set(supportedLanguages.map((l) => l.code));

// Context
const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const readLanguageCookie = useCallback(() => {
    try {
      if (typeof document === 'undefined') return null;
      const cookies = String(document.cookie || '');
      const match = cookies.match(new RegExp(`(?:^|;\\s*)${LANGUAGE_COOKIE_NAME}=([^;]+)`));
      if (!match) return null;
      return decodeURIComponent(match[1] || '');
    } catch (_err) {
      void _err;
      return null;
    }
  }, []);

  const writeLanguageCookie = useCallback((lang) => {
    try {
      if (typeof document === 'undefined') return;
      const normalized = normalizeLanguage(lang);
      const value = encodeURIComponent(normalized || FALLBACK_LANGUAGE);
      const maxAge = 60 * 60 * 24 * 365; // 1y
      document.cookie = `${LANGUAGE_COOKIE_NAME}=${value}; Max-Age=${maxAge}; Path=/; SameSite=Lax`;
    } catch (_err) {
      void _err;
    }
  }, []);

  const testResources = useMemo(() => {
    const mode = import.meta?.env?.MODE;
    const isTest = mode === 'test';
    return isTest && !globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__
      ? globalThis.__VYBE_TEST_I18N__?.resources
      : null;
  }, []);

  const initialLanguage = useMemo(() => {
    try {
      const fromCookie = readLanguageCookie();
      if (typeof fromCookie === 'string' && fromCookie.trim()) {
        const normalized = normalizeLanguage(fromCookie);
        if (SUPPORTED_LANGUAGE_SET.has(normalized)) return normalized;
      }
    } catch (_err) {
      void _err;
    }

    try {
      const mode = import.meta?.env?.MODE;
      const isTest = mode === 'test';
      const configured = isTest ? globalThis.__VYBE_TEST_I18N__?.language : null;
      if (testResources && typeof configured === 'string' && configured.trim()) {
        const normalized = normalizeLanguage(configured);
        if (SUPPORTED_LANGUAGE_SET.has(normalized)) return normalized;
      }
    } catch (_err) {
      void _err;
    }

    try {
      const fromUser = globalThis?.document?.documentElement?.lang;
      if (typeof fromUser === 'string' && fromUser.trim()) {
        const normalized = normalizeLanguage(fromUser);
        if (SUPPORTED_LANGUAGE_SET.has(normalized)) return normalized;
      }
    } catch (_err) {
      void _err;
    }

    try {
      const nav = typeof navigator !== 'undefined' ? navigator.language : '';
      if (typeof nav === 'string' && nav.trim()) {
        const normalized = normalizeLanguage(nav);
        if (SUPPORTED_LANGUAGE_SET.has(normalized)) return normalized;
      }
    } catch (_err) {
      void _err;
    }

    return DEFAULT_LANGUAGE;
  }, [readLanguageCookie, testResources]);

  const [language, setLanguageState] = useState(initialLanguage);
  const [loading, setLoading] = useState(() => !testResources);

  const testResourcesRef = useRef(testResources);
  const loadedLocalesRef = useRef(
    testResources ? new Map(Object.entries(testResources)) : new Map(),
  );
  const loadRequestIdRef = useRef(0);
  const [activeDict, setActiveDict] = useState(() => {
    const fromTest = testResources?.[initialLanguage];
    return fromTest && typeof fromTest === 'object' ? fromTest : {};
  });
  const [fallbackDict, setFallbackDict] = useState(() => {
    const fromTest = testResources?.[FALLBACK_LANGUAGE];
    return fromTest && typeof fromTest === 'object' ? fromTest : {};
  });

  const loaders = useMemo(
    () => ({
      it: () => import('../locales/it.json'),
      en: () => import('../locales/en.json'),
      de: () => import('../locales/de.json'),
      fr: () => import('../locales/fr.json'),
      es: () => import('../locales/es.json'),
      'pt-BR': () => import('../locales/pt-BR.json'),
      ru: () => import('../locales/ru.json'),
      tr: () => import('../locales/tr.json'),
      ja: () => import('../locales/ja.json'),
      ar: () => import('../locales/ar.json'),
      'zh-CN': () => import('../locales/zh-CN.json'),
    }),
    [],
  );

  const loadLocale = useCallback(
    async (lang) => {
      if (loadedLocalesRef.current.has(lang)) {
        return loadedLocalesRef.current.get(lang);
      }

      const loader = loaders[lang];
      if (!loader) return null;

      try {
        const mod = await loader();
        const data = mod?.default && typeof mod.default === 'object' ? mod.default : {};
        loadedLocalesRef.current.set(lang, data);
        return data;
      } catch (_err) {
        void _err;
        return null;
      }
    },
    [loaders],
  );

  const isRTL = language === 'ar';

  useEffect(() => {
    try {
      document.documentElement.lang = language;
      document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
      document.documentElement.classList.toggle('rtl', isRTL);
    } catch (_err) {
      void _err;
    }
  }, [language, isRTL]);

  useEffect(() => {
    const requestId = ++loadRequestIdRef.current;

    const run = async () => {
      const resources = testResourcesRef.current;
      if (resources) {
        const nextActive = resources?.[language] || {};
        const nextFallback = resources?.[FALLBACK_LANGUAGE] || {};
        setActiveDict((prev) => (prev === nextActive ? prev : nextActive));
        setFallbackDict((prev) => (prev === nextFallback ? prev : nextFallback));
        setLoading((prev) => (prev ? false : prev));
        return;
      }

      const normalized = SUPPORTED_LANGUAGE_SET.has(language) ? language : FALLBACK_LANGUAGE;
      const desired = await loadLocale(normalized);

      const fallback =
        normalized === FALLBACK_LANGUAGE ? desired : await loadLocale(FALLBACK_LANGUAGE);
      if (loadRequestIdRef.current !== requestId) return;

      if (desired) setActiveDict((prev) => (prev === desired ? prev : desired));
      if (fallback) setFallbackDict((prev) => (prev === fallback ? prev : fallback));

      setLoading((prev) => (prev ? false : prev));

      if (!desired && normalized !== FALLBACK_LANGUAGE) {
        setLanguageState(FALLBACK_LANGUAGE);
      }
    };

    run();
    return () => {
      if (loadRequestIdRef.current === requestId) {
        loadRequestIdRef.current += 1;
      }
    };
  }, [language, loadLocale]);

  const preloadedAllRef = useRef(false);
  useEffect(() => {
    if (preloadedAllRef.current) return;
    if (testResourcesRef.current) return;
    if (loading) return;
    preloadedAllRef.current = true;

    const schedule = (fn) => {
      if (typeof globalThis.requestIdleCallback === 'function') {
        globalThis.requestIdleCallback(fn, { timeout: 2000 });
        return;
      }
      if (typeof globalThis.requestAnimationFrame === 'function') {
        globalThis.requestAnimationFrame(() => fn());
        return;
      }
      setTimeout(fn, 0);
    };

    const shouldPrefetch = () => {
      try {
        const conn = globalThis.navigator?.connection;
        if (!conn) return true;
        if (conn.saveData) return false;
        const effectiveType = String(conn.effectiveType || '').toLowerCase();
        if (effectiveType.includes('2g')) return false;
        return true;
      } catch (_err) {
        void _err;
        return true;
      }
    };

    const readRecentLanguages = () => {
      try {
        const raw = localStorage.getItem('vybe_lang_recent');
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((v) => typeof v === 'string');
      } catch (_err) {
        void _err;
        return [];
      }
    };

    const dedupe = (list) => {
      const seen = new Set();
      const out = [];
      for (const v of list) {
        if (!v || seen.has(v)) continue;
        seen.add(v);
        out.push(v);
      }
      return out;
    };

    schedule(() => {
      const mode = String(config.i18nPrefetch || 'recent')
        .toLowerCase()
        .trim();
      if (mode === 'none' || mode === 'off' || mode === 'false') return;
      if (!shouldPrefetch()) return;

      const recent = readRecentLanguages();
      const preferred =
        mode === 'all'
          ? dedupe([language, FALLBACK_LANGUAGE, ...supportedLanguages.map((l) => l.code)])
          : dedupe([language, FALLBACK_LANGUAGE, ...recent]).filter((code) =>
              supportedLanguages.some((l) => l.code === code),
            );

      let idx = 0;
      const step = async () => {
        if (idx >= preferred.length) return;
        const code = preferred[idx++];
        try {
          await loadLocale(code);
        } catch (_err) {
          void _err;
        }
        schedule(step);
      };
      schedule(step);
    });
  }, [loadLocale, loading]);

  const rememberLanguage = useCallback((code) => {
    try {
      const normalized = normalizeLanguage(code);
      if (!SUPPORTED_LANGUAGE_SET.has(normalized)) return;
      const raw = localStorage.getItem('vybe_lang_recent');
      const prev = raw ? JSON.parse(raw) : [];
      const list = Array.isArray(prev) ? prev.filter((v) => typeof v === 'string') : [];
      const next = [normalized, ...list.filter((v) => v !== normalized)].slice(0, 3);
      localStorage.setItem('vybe_lang_recent', JSON.stringify(next));
    } catch (_err) {
      void _err;
    }
  }, []);

  const setLanguage = useCallback(
    (next) => {
      const normalized = normalizeLanguage(next);
      const target = SUPPORTED_LANGUAGE_SET.has(normalized) ? normalized : FALLBACK_LANGUAGE;
      setLanguageState((prev) => (prev === target ? prev : target));
      writeLanguageCookie(target);
      rememberLanguage(target);
    },
    [rememberLanguage, writeLanguageCookie],
  );

  const getByPath = useCallback((obj, key) => {
    if (!obj || typeof obj !== 'object') return undefined;
    return key.split('.').reduce((acc, part) => {
      if (!acc || typeof acc !== 'object') return undefined;
      return acc[part];
    }, obj);
  }, []);

  const interpolate = useCallback((text, vars) => {
    if (typeof text !== 'string') return text;
    return text.replace(/{{(\w+)}}/g, (_match, v) => {
      const value = vars?.[v];
      return value === undefined || value === null ? `{{${v}}}` : String(value);
    });
  }, []);

  const missingKeysRef = useRef(new Set());
  const reportMissingKey = useCallback(
    (key) => {
      if (!import.meta.env.DEV) return;
      if (!key || missingKeysRef.current.has(key)) return;
      missingKeysRef.current.add(key);
      console.warn('[i18n] Missing key:', key, { language });
    },
    [language],
  );

  const verifiedRef = useRef(new Set());
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (!language || verifiedRef.current.has(language)) return;
    if (!activeDict || !fallbackDict) return;

    const schedule = (fn) => {
      if (typeof globalThis.requestIdleCallback === 'function') {
        globalThis.requestIdleCallback(fn, { timeout: 500 });
        return;
      }
      if (typeof globalThis.requestAnimationFrame === 'function') {
        globalThis.requestAnimationFrame(() => fn());
        return;
      }
      setTimeout(fn, 0);
    };

    const flattenStringKeys = (obj, prefix = '', out = []) => {
      if (!obj || typeof obj !== 'object') return out;
      for (const [k, v] of Object.entries(obj)) {
        const next = prefix ? `${prefix}.${k}` : k;
        if (typeof v === 'string') out.push(next);
        else if (v && typeof v === 'object' && !Array.isArray(v)) flattenStringKeys(v, next, out);
      }
      return out;
    };

    schedule(() => {
      try {
        const baselineKeys = flattenStringKeys(fallbackDict);
        const missing = [];
        for (const k of baselineKeys) {
          const v = getByPath(activeDict, k);
          if (typeof v !== 'string') missing.push(k);
        }
        verifiedRef.current.add(language);
        if (missing.length) {
          console.warn('[i18n] Locale has missing strings:', {
            language,
            count: missing.length,
            missing,
          });
        }
      } catch (_err) {
        void _err;
      }
    });
  }, [language, activeDict, fallbackDict, getByPath]);

  const t = useCallback(
    (key, maybeVarsOrFallback, maybeFallback) => {
      if (!key) return '';

      const vars =
        typeof maybeVarsOrFallback === 'object' && maybeVarsOrFallback !== null
          ? maybeVarsOrFallback
          : {};
      const fallback =
        typeof maybeVarsOrFallback === 'string'
          ? maybeVarsOrFallback
          : typeof maybeFallback === 'string'
            ? maybeFallback
            : undefined;

      const candidateKeys = (() => {
        if (vars.count !== undefined) {
          const count = Number(vars.count);
          const keys = [];
          if (count === 0) keys.push(`${key}.zero`);
          if (count === 1) keys.push(`${key}.one`);
          keys.push(`${key}.other`);
          return keys;
        }
        if (vars.gender) return [`${key}.${vars.gender}`, key];
        return [key];
      })();

      const resolve = (dict) => {
        for (const k of candidateKeys) {
          const v = getByPath(dict, k);
          if (typeof v === 'string') return v;
        }
        return undefined;
      };

      const value = resolve(activeDict) ?? resolve(fallbackDict);
      if (typeof value === 'string') return interpolate(value, vars);
      if (fallback !== undefined) return fallback;
      reportMissingKey(key);
      return key;
    },
    [activeDict, fallbackDict, getByPath, interpolate, reportMissingKey],
  );

  const getValue = useCallback(
    (key) => {
      if (!key) return undefined;
      const fromActive = getByPath(activeDict, key);
      if (fromActive !== undefined) return fromActive;
      return getByPath(fallbackDict, key);
    },
    [activeDict, fallbackDict, getByPath],
  );

  // Memoize context value
  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      getValue,
      supportedLanguages,
      isRTL,
      loading,
    }),
    [language, setLanguage, t, getValue, isRTL, loading],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

// Custom hook
export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    if (import.meta.env.MODE === 'test') {
      return {
        language: DEFAULT_LANGUAGE,
        setLanguage: () => {},
        t: (key, _vars, fallback) => fallback ?? key,
        getValue: () => undefined,
        supportedLanguages,
        isRTL: false,
        loading: false,
      };
    }
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

export default LanguageContext;

LanguageProvider.propTypes = {
  children: PropTypes.node,
};
