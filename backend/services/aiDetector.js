/**
 * aiDetector.js
 * Heuristic AI-generated content detector for VYBE.
 * Detects text likely written by an AI (ChatGPT, etc.) using linguistic patterns.
 * Supports Italian and English.
 */

// --- English AI-signature patterns ---
const EN_PATTERN_WEIGHTS = new Map([
  ['furthermore', 6],
  ['moreover', 6],
  ['leverage', 8],
  ['synergy', 8],
  ['delve', 8],
  ['it is worth noting', 8],
  ['it is important to note', 8],
  ['in conclusion', 6],
  ['in summary', 6],
  ['to summarize', 6],
  ['as previously mentioned', 7],
  ['in this context', 5],
  ['it should be noted', 7],
  ['needless to say', 6],
  ['in light of this', 6],
]);

// --- Italian AI-signature patterns (ChatGPT in italiano) ---
const IT_PATTERN_WEIGHTS = new Map([
  ['inoltre', 5],
  ['pertanto', 6],
  ['tuttavia', 5],
  ['in conclusione', 7],
  ['in sintesi', 7],
  ['in questo contesto', 6],
  ['vale la pena notare', 8],
  ['come accennato in precedenza', 8],
  ['nel complesso', 5],
  ['alla luce di tutto questo', 7],
  ['in linea generale', 6],
  ['e opportuno sottolineare', 8],
  ['si evince che', 7],
  ['in definitiva', 6],
  ['e importante sottolineare', 8],
]);

// --- Explicit AI self-disclosure patterns ---
const EXPLICIT_PATTERNS_EN = ['as an ai', 'as a language model', 'i am an ai', 'i am a chatbot'];
const EXPLICIT_PATTERNS_IT = [
  'come intelligenza artificiale',
  'come modello linguistico',
  'sono un assistente ai',
  'sono un chatbot',
  'sono un modello di linguaggio',
];

/**
 * Computes a 0-100 heuristic AI score for the given text.
 * Higher score = more likely AI-generated.
 */
export function heuristicAIScore(text = '') {
  if (!text || typeof text !== 'string') return 0;
  const lower = text.toLowerCase();
  const len = lower.length;

  let raw = 0;

  // Check English patterns
  for (const [phrase, w] of EN_PATTERN_WEIGHTS.entries()) {
    const re = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}\\b`, 'g');
    const matches = lower.match(re);
    if (matches) raw += w * matches.length;
  }

  // Check Italian patterns
  for (const [phrase, w] of IT_PATTERN_WEIGHTS.entries()) {
    const re = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}\\b`, 'g');
    const matches = lower.match(re);
    if (matches) raw += w * matches.length;
  }

  // Explicit AI self-disclosure (high confidence)
  [...EXPLICIT_PATTERNS_EN, ...EXPLICIT_PATTERNS_IT].forEach((p) => {
    if (lower.includes(p)) raw += 25;
  });

  // Sentence uniformity heuristic: AI tends to write uniform-length sentences
  const sentences = lower
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length >= 3) {
    const lengths = sentences.map((s) => s.length);
    const mean = lengths.reduce((a, b) => a + b, 0) / (lengths.length || 1);
    const variance =
      lengths.reduce((acc, l) => acc + Math.pow(l - mean, 2), 0) / (lengths.length || 1);
    if (variance < 500 && mean > 80) {
      raw += 15; // very uniform long sentences = AI signature
    }
  }

  const norm = Math.log(len + 10);
  const score = Math.min(100, (Math.round((raw / (norm * 10)) * 100) / 100) * 100) || 0;
  return Math.max(0, Math.min(100, score));
}

/**
 * Returns a labeled result for AI content detection.
 * Thresholds: 0-30 = human, 30-60 = uncertain, 60-100 = AI
 */
export async function detectAIContent(text) {
  const score = heuristicAIScore(text || '');
  const isAI = score > 60;
  const isUncertain = score > 30 && score <= 60;

  let label = null;
  if (isAI) label = 'Generato con IA';
  else if (isUncertain) label = 'Possibile contenuto IA';

  return {
    score,
    isAI,
    isUncertain,
    label,
    confidence: isAI ? 'high' : isUncertain ? 'medium' : 'low',
  };
}
