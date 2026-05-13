import { describe, it, expect } from 'vitest';
import { applyDensity, normalizeDensity } from './density';

describe('density utils', () => {
  it('normalizeDensity → normalizza valori e fallback a comfortable', () => {
    expect(normalizeDensity('compact')).toBe('compact');
    expect(normalizeDensity('COZY')).toBe('cozy');
    expect(normalizeDensity('')).toBe('comfortable');
    expect(normalizeDensity('unknown')).toBe('comfortable');
  });

  it('applyDensity(compact) setta le variabili CSS attese', () => {
    const res = applyDensity('compact');
    expect(res.ok).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--feed-gap')).toBe('4px');
    expect(document.documentElement.style.getPropertyValue('--feed-padding')).toBe('8px');
    expect(document.documentElement.style.getPropertyValue('--feed-font-scale')).toBe('0.9');
    expect(document.documentElement.style.transition).toBe('all 200ms ease-in-out');
  });

  it('applyDensity(comfortable) setta le variabili CSS attese', () => {
    const res = applyDensity('comfortable');
    expect(res.ok).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--feed-gap')).toBe('12px');
    expect(document.documentElement.style.getPropertyValue('--feed-padding')).toBe('16px');
    expect(document.documentElement.style.getPropertyValue('--feed-font-scale')).toBe('1');
  });

  it('applyDensity(cozy) setta le variabili CSS attese', () => {
    const res = applyDensity('cozy');
    expect(res.ok).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--feed-gap')).toBe('20px');
    expect(document.documentElement.style.getPropertyValue('--feed-padding')).toBe('24px');
    expect(document.documentElement.style.getPropertyValue('--feed-font-scale')).toBe('1.05');
  });
});
