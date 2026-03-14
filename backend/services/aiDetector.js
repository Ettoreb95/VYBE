export function heuristicAIScore(text = '') {
  if (!text || typeof text !== 'string') return 0;
  const lower = text.toLowerCase();
  const len = lower.length;

  const patternWeights = new Map([
    ['furthermore', 6],
    ['moreover', 6],
    ['leverage', 8],
    ['synergy', 8],
    ['delve', 8],
    ['it is worth noting', 8],
  ]);

  let raw = 0;
  for (const [phrase, w] of patternWeights.entries()) {
    const re = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}\\b`, 'g');
    const matches = lower.match(re);
    if (matches) raw += w * matches.length;
  }

  const explicitPatterns = ['as an ai', 'as a language model'];
  explicitPatterns.forEach((p) => {
    if (lower.includes(p)) raw += 25;
  });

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
      raw += 15;
    }
  }

  const norm = Math.log(len + 10);
  const score = Math.min(100, (Math.round((raw / (norm * 10)) * 100) / 100) * 100) || 0;
  return Math.max(0, Math.min(100, score));
}

export async function detectAIContent(text) {
  const score = heuristicAIScore(text || '');
  const isAI = score > 60;
  return {
    score,
    isAI,
    label: isAI ? '🤖 Sviluppato con IA' : null,
  };
}
