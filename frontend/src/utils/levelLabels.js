export const LEVEL_LABELS = {
  0: 'Novizio',
  1: 'Apprendista',
  2: 'Esperto',
  3: 'Mentore',
  4: 'Maestro',
};

export function getLevelLabel(level) {
  const n = Number(level);
  if (Number.isNaN(n) || n < 0) return LEVEL_LABELS[0];
  return LEVEL_LABELS[n] ?? LEVEL_LABELS[0];
}
