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
 * @param {string} hex Normalized "#rrggbb"
 * @returns {{ r: number, g: number, b: number }|null}
 */
export const hexToRgb = (hex) => {
  const h = normalizeHexColor(hex);
  if (!h) return null;
  return {
    r: parseInt(h.slice(1, 3), 16),
    g: parseInt(h.slice(3, 5), 16),
    b: parseInt(h.slice(5, 7), 16),
  };
};

/**
 * @param {number} c 0..1
 * @returns {number}
 */
export const srgbToLinear = (c) => {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};

/**
 * @param {string} hex Normalized "#rrggbb"
 * @returns {number|null} Relative luminance per WCAG (0..1)
 */
export const relativeLuminance = (hex) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const r = srgbToLinear(rgb.r / 255);
  const g = srgbToLinear(rgb.g / 255);
  const b = srgbToLinear(rgb.b / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/**
 * @param {number} l1 0..1
 * @param {number} l2 0..1
 * @returns {number}
 */
export const contrastRatio = (l1, l2) => {
  const a = Math.max(l1, l2);
  const b = Math.min(l1, l2);
  return (a + 0.05) / (b + 0.05);
};

/**
 * Picks an on-accent text color that maximizes contrast against the accent.
 *
 * @param {string} hex Normalized "#rrggbb"
 * @returns {"#ffffff"|"#111827"}
 */
export const getOnAccentColor = (hex) => {
  const lAccent = relativeLuminance(hex);
  if (lAccent === null) return '#ffffff';

  const lWhite = 1;
  const lNearBlack = relativeLuminance('#111827') ?? 0;

  const cWhite = contrastRatio(lAccent, lWhite);
  const cNearBlack = contrastRatio(lAccent, lNearBlack);

  return cNearBlack > cWhite ? '#111827' : '#ffffff';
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
  root.style.setProperty('--text-on-accent', getOnAccentColor(hex));

  return { ok: true, hex };
};
