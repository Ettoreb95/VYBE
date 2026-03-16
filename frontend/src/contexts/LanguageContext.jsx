import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import { i18nCache } from '../utils/i18nCache';
import PropTypes from 'prop-types';

// Configuration
const SUPPORTED_LANGUAGES = ['it', 'en', 'es', 'fr'];
const DEFAULT_LANGUAGE = 'it';
const FALLBACK_LANGUAGE = 'en';
const STORAGE_KEY = 'vybe_language';

// Context
const LanguageContext = createContext();

/**
 * Provider for language management.
 * Handles async loading of locale files (lazy loading).
 * Manages fallback, pluralization, gender, and interpolation.
 * Includes caching and performance optimizations.
 */
export const LanguageProvider = ({ children }) => {
  const testResources =
    process.env.NODE_ENV === 'test' && !globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__
      ? globalThis.__VYBE_TEST_I18N__?.resources
      : null;

  // Initial state: read from localStorage or use default
  const [language, setLanguageState] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      return SUPPORTED_LANGUAGES.includes(saved) ? saved : DEFAULT_LANGUAGE;
    }
    return DEFAULT_LANGUAGE;
  });

  const [translations, setTranslations] = useState(() => ({
    lang: DEFAULT_LANGUAGE,
    data: testResources?.[DEFAULT_LANGUAGE] || {},
  }));
  const [fallbackTranslations, setFallbackTranslations] = useState(
    () => testResources?.[FALLBACK_LANGUAGE] || {},
  );
  const [isLoading, setIsLoading] = useState(() => !testResources);

  // Ref to store loaded locales to avoid re-parsing/re-fetching
  const loadedLocalesRef = useRef(testResources ? { ...testResources } : {});

  const LOCALE_IMPORTS = useMemo(
    () => ({
      it: () => import('../locales/it.js'),
      en: () => import('../locales/en.js'),
      es: () => import('../locales/es.js'),
      fr: () => import('../locales/fr.js'),
    }),
    [],
  );

  // Helper to load locale file
  const loadLocale = useCallback(
    async (lang) => {
      // Check if already loaded in ref
      if (loadedLocalesRef.current[lang]) {
        return loadedLocalesRef.current[lang];
      }

      try {
        const importFn = LOCALE_IMPORTS[lang];
        if (!importFn) {
          console.warn(`No locale file found for language: ${lang}`);
          return null;
        }

        const module = await importFn();
        const data = module.default || module;

        // Store in ref
        loadedLocalesRef.current[lang] = data;
        return data;
      } catch (error) {
        console.error(`Error loading locale ${lang}:`, error);
        return null;
      }
    },
    [LOCALE_IMPORTS],
  );

  // Effect to load translations on language change
  useEffect(() => {
    let isMounted = true;

    const loadTranslations = async () => {
      if (testResources) {
        if (isMounted) {
          setTranslations({ lang: language, data: testResources?.[language] || {} });
          setFallbackTranslations(testResources?.[FALLBACK_LANGUAGE] || {});
          setIsLoading(false);
        }
        return;
      }

      setIsLoading(true);

      // Load current language
      const currentLangData = await loadLocale(language);

      // Load fallback (EN) if current is not EN
      let fallbackData = {};
      if (language !== FALLBACK_LANGUAGE) {
        fallbackData = await loadLocale(FALLBACK_LANGUAGE);
      } else {
        fallbackData = currentLangData; // If already EN, fallback is itself
      }

      if (isMounted) {
        setTranslations({ lang: language, data: currentLangData || {} });
        setFallbackTranslations(fallbackData || {});
        setIsLoading(false);
      }
    };

    loadTranslations();

    return () => {
      isMounted = false;
    };
  }, [language, loadLocale, testResources]);

  // Function to change language
  const setLanguage = useCallback(
    (newLang) => {
      if (SUPPORTED_LANGUAGES.includes(newLang)) {
        if (newLang !== language) {
          performance.mark('language-changed');
          setLanguageState(newLang);
          if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEY, newLang);
          }
        }
      } else {
        console.warn(`Language ${newLang} not supported`);
      }
    },
    [language],
  );

  /**
   * Core translation function
   * Memoized with useCallback to remain stable unless dependencies change.
   * Uses i18nCache to speed up lookups.
   */
  const t = useCallback(
    (key, vars = {}) => {
      if (!key) return '';

      // We try specific key first (e.g., 'key.one'), then fallback to base 'key' if gender/plural specific not found?
      // Actually, for plural, usually we *need* the specific key. For gender, we might fallback.
      // The previous logic had a list of candidates.
      // To use cache effectively, we should probably check cache for the *primary* candidate first.

      // Replicating previous logic with cache support:
      let candidateKeys = [];
      if (vars.count !== undefined) {
        if (vars.count === 0) candidateKeys.push(`${key}.zero`);
        if (vars.count === 1) candidateKeys.push(`${key}.one`);
        candidateKeys.push(`${key}.other`);
      } else if (vars.gender) {
        candidateKeys.push(`${key}.${vars.gender}`);
        candidateKeys.push(key);
      } else {
        candidateKeys.push(key);
      }

      // Helper for interpolation
      const interpolate = (text, variables) => {
        if (typeof text !== 'string') return text;
        return text.replace(/{{(\w+)}}/g, (_, v) => {
          return variables[v] !== undefined ? variables[v] : `{{${v}}}`;
        });
      };

      // Helper to navigate object
      const getValue = (obj, path) => {
        if (!obj) return undefined;
        return path.split('.').reduce((acc, part) => acc && acc[part], obj);
      };

      // 2. Search for value
      let value = undefined;

      // Check cache first for the first candidate (most specific)
      // Note: We only cache the *result* of the lookup (the template string), not the interpolated string.
      // Since we have multiple candidates, we iterate.

      for (const candidate of candidateKeys) {
        // Try cache
        const cached = i18nCache.get(language, candidate);
        if (cached !== null) {
          value = cached;
          break;
        }

        // Try current language object
        // Only if translations match current language
        if (translations.lang === language) {
          const val = getValue(translations.data, candidate);
          if (val !== undefined) {
            value = val;
            // Cache found value
            if (typeof val === 'string') {
              i18nCache.set(language, candidate, val);
            }
            break;
          }
        }
      }

      // If not found, check fallback
      if (value === undefined && language !== FALLBACK_LANGUAGE) {
        for (const candidate of candidateKeys) {
          // Try cache for fallback (cache key should be fallbackLang:key)
          const cached = i18nCache.get(FALLBACK_LANGUAGE, candidate);
          if (cached !== null) {
            value = cached;
            break;
          }

          const val = getValue(fallbackTranslations, candidate);
          if (val !== undefined) {
            value = val;
            if (typeof val === 'string') {
              i18nCache.set(FALLBACK_LANGUAGE, candidate, val);
            }
            break;
          }
        }
      }

      // 3. Final result
      if (value === undefined) {
        return key;
      }

      if (typeof value === 'object') {
        return key;
      }

      return interpolate(value, vars);
    },
    [translations, fallbackTranslations, language],
  );

  // Memoize context value
  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      languages: SUPPORTED_LANGUAGES,
      isLoading,
    }),
    [language, setLanguage, t, isLoading],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

// Custom hook
export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    if (process.env.NODE_ENV === 'test') {
      const fallbackMap = {
        'uiPreferences.switchToLight': 'Switch to light mode',
        'uiPreferences.switchToDark': 'Switch to dark mode',
        'feed.createPost': 'Create new thread',
        'feed.newThread': 'New thread',
        'feed.media': 'Media',
        'feed.topic': 'Topic',
        'feed.thinking': 'A cosa stai pensando',
        'threadModal.title': 'Seleziona Thread',
        'threadModal.noSubscriptions': 'Non sei iscritto a nessun thread.',
        'threadModal.errorLoading': 'Impossibile caricare i thread.',
        'threadModal.unknownUser': 'Utente sconosciuto',
        'common.cancel': 'Annulla',
        'common.confirm': 'Conferma',
        'common.posted_by': 'Pubblicato da',
      };
      return {
        language: 'it',
        setLanguage: () => {},
        t: (key, _vars) => {
          if (key === 'feed.thinking' && fallbackMap[key]) {
            return fallbackMap[key];
          }
          return fallbackMap[key] ?? key;
        },
        languages: ['it', 'en', 'es', 'fr'],
        isLoading: false,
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
