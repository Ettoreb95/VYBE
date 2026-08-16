import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { applyAccentColor, hexToRgba, isValidHexColor, normalizeHexColor } from './accentColor';

describe('accentColor utils', () => {
  it('normalizeHexColor → normalizza in lowercase', () => {
    expect(normalizeHexColor('#6366F1')).toBe('#6366f1');
    expect(normalizeHexColor('6366F1')).toBe('#6366f1');
  });

  it('normalizeHexColor → espande #rgb', () => {
    expect(normalizeHexColor('#0eA')).toBe('#00eeaa');
  });

  it('isValidHexColor → valida solo formati corretti', () => {
    expect(isValidHexColor('#6366f1')).toBe(true);
    expect(isValidHexColor('#6366f')).toBe(false);
    expect(isValidHexColor('not-a-color')).toBe(false);
    expect(isValidHexColor('')).toBe(false);
  });

  it('hexToRgba → genera rgba con alpha', () => {
    expect(hexToRgba('#000000', 0.15)).toBe('rgba(0, 0, 0, 0.15)');
    expect(hexToRgba('#ffffff', 0.15)).toBe('rgba(255, 255, 255, 0.15)');
  });

  describe('applyAccentColor', () => {
    const originalSupports = globalThis.CSS?.supports;

    beforeEach(() => {
      document.documentElement.style.removeProperty('--accent');
      document.documentElement.style.removeProperty('--accent-soft');
      document.documentElement.style.removeProperty('--text-on-accent');
    });

    afterEach(() => {
      if (globalThis.CSS) globalThis.CSS.supports = originalSupports;
    });

    it('setta --accent e --accent-soft con color-mix quando supportato', () => {
      if (!globalThis.CSS) globalThis.CSS = {};
      globalThis.CSS.supports = vi.fn(() => true);

      const res = applyAccentColor('#6366F1');
      expect(res.ok).toBe(true);
      expect(res.hex).toBe('#6366f1');
      expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#6366f1');
      expect(document.documentElement.style.getPropertyValue('--accent-soft')).toContain(
        'color-mix(',
      );
      expect(document.documentElement.style.getPropertyValue('--accent-soft')).toContain('#6366f1');
      expect(document.documentElement.style.getPropertyValue('--text-on-accent')).toBe('#ffffff');
    });

    it('fallback: setta --accent-soft in rgba quando color-mix non è supportato', () => {
      if (!globalThis.CSS) globalThis.CSS = {};
      globalThis.CSS.supports = vi.fn(() => false);

      const res = applyAccentColor('#6366f1');
      expect(res.ok).toBe(true);
      expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#6366f1');
      expect(document.documentElement.style.getPropertyValue('--accent-soft')).toBe(
        'rgba(99, 102, 241, 0.15)',
      );
      expect(document.documentElement.style.getPropertyValue('--text-on-accent')).toBe('#ffffff');
    });

    it('non applica nulla se hex non valido', () => {
      if (!globalThis.CSS) globalThis.CSS = {};
      globalThis.CSS.supports = vi.fn(() => true);

      const res = applyAccentColor('invalid');
      expect(res.ok).toBe(false);
      expect(document.documentElement.style.getPropertyValue('--accent')).toBe('');
      expect(document.documentElement.style.getPropertyValue('--accent-soft')).toBe('');
      expect(document.documentElement.style.getPropertyValue('--text-on-accent')).toBe('');
    });
  });
});
