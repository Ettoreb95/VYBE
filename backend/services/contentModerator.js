import OffensiveTerm from '../models/offensiveTerm.model.js';
import logger from '../utils/logger.js';

const langList = ['it', 'en', 'es', 'fr', 'de'];

export const normalizeLeetSpeak = (text) => {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/4|@/g, 'a')
    .replace(/3/g, 'e')
    .replace(/1|!/g, 'i')
    .replace(/0/g, 'o')
    .replace(/5|\$/g, 's')
    .replace(/7|\+/g, 't');
};

const buildFuzzyRegex = (term) => {
  const chars = term.split('').map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = chars.join('[\\s\\W_]*');
  return new RegExp(pattern, 'i');
};

/**
 * Modera il contenuto testuale controllando termini offensivi nel DB.
 * Fail-open: se il DB non risponde, restituisce action 'allow' con un warning.
 */
export const moderateContent = async (text, options = {}) => {
  const language = options.language || 'auto';
  const context = options.context || 'general';

  const normalized = normalizeLeetSpeak(text || '');

  let langFilter;
  if (language === 'auto') langFilter = { language: { $in: ['all', ...langList] } };
  else if (langList.includes(language)) langFilter = { language: { $in: ['all', language] } };
  else langFilter = { language: 'all' };

  let terms;
  try {
    terms = await OffensiveTerm.find({ isActive: true, ...langFilter }).lean();
  } catch (err) {
    logger.error('[ContentModerator] DB error fetching terms, fail-open', { err: err.message });
    return { action: 'allow', severity: 0, flaggedTerms: [], warningMessage: null, error: true };
  }

  let score = 0;
  const flaggedTerms = [];

  for (const t of terms) {
    if (Array.isArray(t.safeContext) && t.safeContext.includes(context)) continue;
    if (!t.term || typeof t.term !== 'string') continue;
    const re = buildFuzzyRegex(t.term);
    if (re.test(normalized)) {
      score += typeof t.severity === 'number' ? t.severity : 0;
      flaggedTerms.push({
        term: t.term,
        language: t.language,
        category: t.category,
        severity: t.severity,
      });
    }
  }

  let action = 'allow';
  if (score >= 7) action = 'hide';
  else if (score >= 4) action = 'warn';
  else if (score >= 2) action = 'flag';

  let warningMessage = null;
  if (action === 'warn') warningMessage = 'Contenuto potenzialmente offensivo rilevato';
  if (action === 'flag') warningMessage = 'Contenuto in revisione';
  if (action === 'hide') warningMessage = 'Contenuto nascosto in attesa di revisione';

  return { action, severity: score, flaggedTerms, warningMessage };
};

export const reportTerm = async (term, language, _reporterId) => {
  const lang = langList.includes(language) ? language : 'all';
  const existing = await OffensiveTerm.findOne({ term: term.toLowerCase(), language: lang });
  if (existing) {
    existing.reportCount = (existing.reportCount || 0) + 1;
    if (existing.reportCount >= 10 && existing.isActive === false) {
      existing.isActive = true;
      existing.severity = 5;
      existing.category = existing.category || 'slang';
    }
    await existing.save();
    return existing;
  }
  const created = await OffensiveTerm.create({
    term: term.toLowerCase(),
    language: lang,
    category: 'pending_review',
    severity: 3,
    isActive: false,
    reportCount: 1,
  });
  return created;
};

export const markFalsePositive = async (term) => {
  const doc = await OffensiveTerm.findOne({ term: term.toLowerCase() });
  if (!doc) return null;
  doc.falsePositiveCount = (doc.falsePositiveCount || 0) + 1;
  if (doc.falsePositiveCount >= 5) {
    doc.isActive = false;
  }
  await doc.save();
  return doc;
};

export const getContextFromPost = (post) => {
  const content = (post?.content || '').toLowerCase();
  const topic = post?.topic || 'general';
  if (/#irony|#ironia/.test(content)) return 'irony';
  if (/#quote|#citazione/.test(content)) return 'quote';
  if (/#news|#notizie|#attualità/.test(content)) return 'news';
  if (topic === 'fonte') return 'quote';
  if (topic === 'news') return 'news';
  return 'general';
};

export default {
  normalizeLeetSpeak,
  moderateContent,
  reportTerm,
  markFalsePositive,
  getContextFromPost,
};
