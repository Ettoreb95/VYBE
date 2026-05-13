/**
 * @typedef {'compact'|'comfortable'|'cozy'} FeedDensity
 */

/**
 * @param {unknown} value
 * @returns {FeedDensity}
 */
export const normalizeDensity = (value) => {
  const v = String(value || '')
    .trim()
    .toLowerCase();
  if (v === 'compact') return 'compact';
  if (v === 'cozy') return 'cozy';
  return 'comfortable';
};

/**
 * Applies feed density variables globally.
 *
 * @param {FeedDensity} density
 * @returns {{ ok: boolean, density: FeedDensity }}
 */
export const applyDensity = (density) => {
  const root = globalThis?.document?.documentElement;
  if (!root) return { ok: false, density: normalizeDensity(density) };

  const d = normalizeDensity(density);

  try {
    root.style.transition = 'all 200ms ease-in-out';
  } catch (_err) {
    void _err;
  }

  try {
    if (d === 'compact') {
      root.style.setProperty('--feed-gap', '4px');
      root.style.setProperty('--feed-padding', '8px');
      root.style.setProperty('--feed-font-scale', '0.9');
    } else if (d === 'cozy') {
      root.style.setProperty('--feed-gap', '20px');
      root.style.setProperty('--feed-padding', '24px');
      root.style.setProperty('--feed-font-scale', '1.05');
    } else {
      root.style.setProperty('--feed-gap', '12px');
      root.style.setProperty('--feed-padding', '16px');
      root.style.setProperty('--feed-font-scale', '1');
    }
  } catch (_err) {
    return { ok: false, density: d };
  }

  return { ok: true, density: d };
};
