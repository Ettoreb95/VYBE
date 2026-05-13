/**
 * @param {string} input
 * @returns {string|null} Normalized hex color in the form "#rrggbb" (lowercase), or null if invalid.
 */
export const normalizeHexColor = (input) => {
  const raw = String(input || '').trim();
  if (!raw) return null;

  const withHash = raw.startsWith('#') ? raw : `#${raw}`;
  const hex = withHash.toLowerCase();

  if (/^#[0-9a-f]{6}$/.test(hex)) return hex;

  if (/^#[0-9a-f]{3}$/.test(hex)) {
    const r = hex[1];
    const g = hex[2];
    const b = hex[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }

  return null;
};

/**
 * @param {string} value
 * @returns {boolean}
 */
export const isValidHexColor = (value) => normalizeHexColor(value) !== null;

/**
 * @param {string} hex Normalized "#rrggbb"
 * @param {number} alpha 0..1
 * @returns {string} rgba(...) string
 */
export const hexToRgba = (hex, alpha) => {
  const h = normalizeHexColor(hex);
  if (!h) return `rgba(0, 0, 0, ${Number(alpha) || 0})`;
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);
  const a = Math.min(1, Math.max(0, Number(alpha)));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};

/**
 * @returns {boolean}
 */
export const supportsColorMix = () => {
  try {
    const css = globalThis?.CSS;
    return (
      typeof css !== 'undefined' &&
      typeof css.supports === 'function' &&
      css.supports('color', 'color-mix(in srgb, #000000 15%, transparent)')
    );
  } catch (_err) {
    return false;
  }
};

/**
 * Applies the accent CSS variables globally.
 * - --accent is set to the provided hex
 * - --accent-soft uses color-mix when supported, otherwise falls back to rgba(..., 0.15)
 *
 * @param {string} inputHex
 * @returns {{ ok: boolean, hex: string|null }} Result with normalized hex.
 */
export const applyAccentColor = (inputHex) => {
  const root = document?.documentElement;
  if (!root) return { ok: false, hex: null };

  const hex = normalizeHexColor(inputHex);
  if (!hex) return { ok: false, hex: null };

  root.style.setProperty('--accent', hex);

  const soft = supportsColorMix()
    ? `color-mix(in srgb, ${hex} 15%, transparent)`
    : hexToRgba(hex, 0.15);
  root.style.setProperty('--accent-soft', soft);

  return { ok: true, hex };
};
