import { formatDistanceToNow } from 'date-fns';
import { it, enUS } from 'date-fns/locale';

const LOCALES = { it, en: enUS };

export function formatDate(date, locale = 'it-IT', options = {}) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    ...options,
  }).format(new Date(date));
}

export function formatRelativeTime(date, lang = 'it') {
  return formatDistanceToNow(new Date(date), {
    addSuffix: true,
    locale: LOCALES[lang] || it,
  });
}

export function formatNumber(num, locale = 'it-IT') {
  return new Intl.NumberFormat(locale).format(num);
}

export function formatCompact(num, locale = 'it-IT') {
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(num);
}

export function formatCurrency(amount, currency = 'EUR', locale = 'it-IT') {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amount);
}

