import { useLanguage } from '../contexts/LanguageContext';
import {
  formatDate,
  formatRelativeTime,
  formatNumber,
  formatCompact,
} from '../utils/formatters.js';

export function useFormatters() {
  const { language } = useLanguage();
  const lang = language || 'it';
  const locale = lang === 'en' ? 'en-US' : 'it-IT';

  return {
    date: (d, opts) => formatDate(d, locale, opts),
    relative: (d) => formatRelativeTime(d, lang),
    number: (n) => formatNumber(n, locale),
    compact: (n) => formatCompact(n, locale),
  };
}
