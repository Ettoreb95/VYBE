import { describe, it, expect } from 'vitest';
import { applyReduceMotion } from './reduceMotion';

describe('reduceMotion', () => {
  it('applyReduceMotion(true) aggiunge la classe', () => {
    document.documentElement.classList.remove('reduce-motion');
    const ok = applyReduceMotion(true);
    expect(ok).toBe(true);
    expect(document.documentElement.classList.contains('reduce-motion')).toBe(true);
  });

  it('applyReduceMotion(false) rimuove la classe', () => {
    document.documentElement.classList.add('reduce-motion');
    const ok = applyReduceMotion(false);
    expect(ok).toBe(true);
    expect(document.documentElement.classList.contains('reduce-motion')).toBe(false);
  });
});
