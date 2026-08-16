const SUPPORTED = new Set(['it', 'en', 'de', 'fr', 'es', 'pt-BR', 'ru', 'tr', 'ja', 'ar', 'zh-CN']);

export const normalizeLanguage = (input) => {
  if (!input || typeof input !== 'string') return 'en';

  const raw = input.trim();
  if (!raw) return 'en';

  const lower = raw.toLowerCase();

  if (lower.startsWith('pt')) return 'pt-BR';
  if (lower.startsWith('zh')) return 'zh-CN';
  if (lower.startsWith('ar')) return 'ar';

  const base = lower.split('-')[0];

  const mapped = (() => {
    if (base === 'it') return 'it';
    if (base === 'en') return 'en';
    if (base === 'de') return 'de';
    if (base === 'fr') return 'fr';
    if (base === 'es') return 'es';
    if (base === 'ru') return 'ru';
    if (base === 'tr') return 'tr';
    if (base === 'ja') return 'ja';
    return 'en';
  })();

  return SUPPORTED.has(mapped) ? mapped : 'en';
};
