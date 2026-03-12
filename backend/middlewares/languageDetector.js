import i18next from '../config/i18n.js';

export function languageDetector(req, res, next) {
  const lang = req.headers['accept-language']?.split(',')[0]?.split('-')[0] || 'it';
  req.t = (key, opts) => i18next.t(key, { lng: lang, ...opts });
  next();
}
