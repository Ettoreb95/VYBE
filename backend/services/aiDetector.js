/**
 * aiDetector.js
 * Advanced heuristic AI-generated content detector for VYBE.
 * Detects text likely written by an AI (ChatGPT, etc.) using linguistic patterns.
 * Supports Italian and English.
 * v2.0 — Enhanced with structural analysis, entropy scoring, and multi-signal fusion.
 */

// --- English AI-signature patterns ---
const EN_PATTERN_WEIGHTS = new Map([
  ['furthermore', 6],
  ['moreover', 6],
  ['leverage', 8],
  ['synergy', 8],
  ['delve', 10],
  ['it is worth noting', 9],
  ['it is important to note', 9],
  ['in conclusion', 6],
  ['in summary', 6],
  ['to summarize', 6],
  ['as previously mentioned', 7],
  ['in this context', 5],
  ['it should be noted', 7],
  ['needless to say', 6],
  ['in light of this', 6],
  ['it is essential to', 7],
  ['one must consider', 7],
  ['plays a crucial role', 8],
  ['it is imperative', 8],
  ['this underscores', 7],
  ['it is evident that', 7],
  ['a myriad of', 8],
  ['in the realm of', 7],
  ['it goes without saying', 8],
  ['as an ai', 10],
  ['i cannot provide', 9],
  ['as a language model', 10],
  ['certainly', 5],
  ['absolutely', 5],
  ['of course', 4],
  ['rest assured', 7],
  ['I hope this helps', 8],
  ['let me know if you', 7],
  ['feel free to ask', 7],
  ['happy to help', 7],
  ['great question', 8],
]);

// --- Italian AI-signature patterns (ChatGPT in italiano) ---
const IT_PATTERN_WEIGHTS = new Map([
  ['inoltre', 5],
  ['pertanto', 6],
  ['tuttavia', 5],
  ['in conclusione', 7],
  ['in sintesi', 7],
  ['vale la pena notare', 9],
  ['è importante sottolineare', 9],
  ['come precedentemente menzionato', 8],
  ['in questo contesto', 5],
  ['è fondamentale', 7],
  ['gioca un ruolo cruciale', 8],
  ['è imperativo', 8],
  ['ciò evidenzia', 7],
  ['è evidente che', 7],
  ['una miriade di', 8],
  ['nel campo di', 6],
  ['inutile dire', 7],
  ['alla luce di ciò', 7],
  ['spero che questo', 7],
  ['non esitare a chiedere', 7],
  ['sono qui per aiutarti', 8],
  ['ottima domanda', 8],
  ['certamente', 5],
  ['assolutamente', 5],
  ['naturalmente', 4],
  ['come modello linguistico', 10],
  ['come ia', 10],
  ['non posso fornire', 9],
]);

/**
 * Detects the language of the text (basic heuristic).
 */
function detectLanguage(text) {
  const lower = text.toLowerCase();
  const itMarkers = [
    'della',
    'dello',
    'degli',
    'delle',
    'sono',
    'questo',
    'questa',
    'anche',
    'come',
    'non',
    'con',
    'per',
  ];
  const enMarkers = ['the', 'and', 'this', 'that', 'with', 'for', 'are', 'you', 'have', 'not'];
  let itScore = 0;
  let enScore = 0;
  itMarkers.forEach((w) => {
    if (lower.includes(' ' + w + ' ')) itScore++;
  });
  enMarkers.forEach((w) => {
    if (lower.includes(' ' + w + ' ')) enScore++;
  });
  return itScore > enScore ? 'it' : 'en';
}

/**
 * Computes Shannon entropy of character distribution (low entropy = repetitive/AI-like).
 */
function computeEntropy(text) {
  const freq = {};
  for (const ch of text) freq[ch] = (freq[ch] || 0) + 1;
  const len = text.length;
  let entropy = 0;
  for (const count of Object.values(freq)) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

/**
 * Detects excessive use of bullet-point or numbered list structures (common in AI output).
 */
function detectListAbuse(text) {
  const lines = text.split('\n');
  const listLines = lines.filter((l) => /^\s*[-*•]\s+/.test(l) || /^\s*\d+\.\s+/.test(l));
  const ratio = listLines.length / (lines.length || 1);
  return ratio > 0.35 ? Math.round(ratio * 20) : 0;
}

/**
 * Detects perfect paragraph uniformity (AI tends to write very uniform paragraph lengths).
 */
function detectParagraphUniformity(text) {
  const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 20);
  if (paragraphs.length < 3) return 0;
  const lengths = paragraphs.map((p) => p.trim().length);
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance = lengths.reduce((acc, l) => acc + Math.pow(l - mean, 2), 0) / lengths.length;
  const cv = Math.sqrt(variance) / (mean || 1); // coefficient of variation
  // Low CV = uniform = AI-like
  return cv < 0.25 ? 15 : cv < 0.4 ? 8 : 0;
}

/**
 * Detects overly positive/affirmative opening phrases.
 */
function detectPositiveOpeners(text) {
  const lower = text.trim().toLowerCase();
  const openers = [
    'great question',
    'certainly!',
    'absolutely!',
    'of course!',
    'sure!',
    'happy to help',
    'ottima domanda',
    'certamente!',
    'assolutamente!',
    'naturalmente!',
    'certo!',
  ];
  return openers.some((o) => lower.startsWith(o)) ? 12 : 0;
}

/**
 * Core heuristic scoring engine.
 * Returns a raw score (higher = more AI-like).
 */
function computeHeuristicScore(text) {
  if (typeof text !== 'string') return 0;
  if (!text || text.length < 30) return 0;

  const lower = text.toLowerCase();
  const lang = detectLanguage(text);
  const patterns = lang === 'it' ? IT_PATTERN_WEIGHTS : EN_PATTERN_WEIGHTS;
  const len = text.length;

  let raw = 0;

  // 1. Pattern matching
  for (const [phrase, weight] of patterns) {
    if (lower.includes(phrase)) raw += weight;
  }

  // 2. Sentence length analysis
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 5);
  if (sentences.length > 2) {
    const lengths = sentences.map((s) => s.trim().split(/\s+/).length);
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const variance =
      lengths.reduce((acc, l) => acc + Math.pow(l - mean, 2), 0) / (lengths.length || 1);
    if (variance < 500 && mean > 80) {
      raw += 15; // very uniform long sentences = AI signature
    } else if (variance < 300 && mean > 15) {
      raw += 10; // moderately uniform = suspicious
    }
  }

  // 3. Punctuation-to-word ratio heuristic
  const wordCount = lower.split(/\s+/).filter(Boolean).length;
  if (wordCount < 8) return 0;
  const contractions = (
    lower.match(/\b(don't|can't|won't|I'm|it's|that's|non \u00e8|non c'\u00e8)\b/gi) || []
  ).length;
  if (wordCount > 20 && contractions === 0) raw += 5;

  // 4. Entropy analysis (low entropy = AI-like)
  const entropy = computeEntropy(lower);
  if (entropy < 3.8) raw += 15;
  else if (entropy < 4.1) raw += 7;

  // 5. List abuse detection
  raw += detectListAbuse(text);

  // 6. Paragraph uniformity
  raw += detectParagraphUniformity(text);

  // 7. Positive opener detection
  raw += detectPositiveOpeners(text);

  // 8. Excessive hedging / disclaimer patterns
  const hedges = [
    'please note',
    'it is important to',
    'keep in mind',
    'si prega di notare',
    'è importante ricordare',
    'tieni presente',
  ];
  const hedgeCount = hedges.filter((h) => lower.includes(h)).length;
  if (hedgeCount >= 2) raw += hedgeCount * 5;

  // 9. Explicit AI self-disclosure boost (Italian/English)
  const explicitAI = [
    'intelligenza artificiale',
    'come intelligenza artificiale',
    'as an ai',
    'as a language model',
    'non posso esprimere opinioni personali',
  ];
  if (explicitAI.some((p) => lower.includes(p))) raw += 20;

  // Normalize score to 0-100
  const norm = Math.log(len + 10);
  const score = Math.min(100, (Math.round((raw / (norm * 12)) * 100) / 100) * 100) || 0;
  return Math.max(0, Math.min(100, score));
}

export function heuristicAIScore(text) {
  const score = computeHeuristicScore(text);
  const isAI = score > 65;
  const isUncertain = score > 35 && score <= 65;
  const label = isAI ? 'Generato con IA' : isUncertain ? 'Possibile contenuto IA' : 'Umano';
  return { score, label };
}

/**
 * Returns a labeled result for AI content detection.
 * Thresholds: 0-30 = human, 30-60 = uncertain, 60-100 = AI
 */
export async function detectAIContent(text) {
  const score = computeHeuristicScore(text || '');
  const isAI = score > 65;
  const isUncertain = score > 35 && score <= 65;
  const label = isAI ? 'Generato con IA' : isUncertain ? 'Possibile contenuto IA' : 'Umano';
  return {
    score,
    isAI,
    isUncertain,
    label,
    confidence: isAI ? 'high' : isUncertain ? 'medium' : 'low',
    language: detectLanguage(text || ''),
    details: {
      entropy: computeEntropy((text || '').toLowerCase()),
      listAbuse: detectListAbuse(text || ''),
      paragraphUniformity: detectParagraphUniformity(text || ''),
      positiveOpener: detectPositiveOpeners(text || '') > 0,
    },
  };
}
