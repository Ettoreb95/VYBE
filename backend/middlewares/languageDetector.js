import i18next from '../config/i18n.js';
import User from '../models/user.model.js';

export async function languageDetector(req, res, next) {
  try {
    const queryLang = typeof req.query?.lang === 'string' ? req.query.lang.trim() : '';
    let userLang = '';
    if (!queryLang && req.userId) {
      try {
        const u = await User.findById(req.userId).select('preferredLanguage').lean();
        userLang = u?.preferredLanguage || '';
      } catch {
        userLang = '';
      }
    }
    const headerLang =
      req.headers['accept-language']?.split(',')[0]?.split('-')[0]?.trim().toLowerCase() || '';

    let lang =
      (queryLang && queryLang !== 'auto' ? queryLang : '') ||
      (userLang && userLang !== 'auto' ? userLang : '') ||
      headerLang ||
      'en';

    // Normalize language code (e.g., 'EN-us' -> 'en')
    lang = String(lang).split('-')[0].toLowerCase();

    req.preferredLang = lang;
    req.t = (key, opts) => i18next.t(key, { lng: lang, ...opts });
    next();
  } catch {
    req.preferredLang =
      req.headers['accept-language']?.split(',')[0]?.split('-')[0]?.trim().toLowerCase() || 'en';
    req.t = (key, opts) => i18next.t(key, { lng: req.preferredLang, ...opts });
    next();
  }
}
