import { describe, it, expect } from 'vitest';
import { normalizeLanguage } from './normalizeLanguage';

describe('normalizeLanguage', () => {
  it('normalizeLanguage(de-DE) => de', () => {
    expect(normalizeLanguage('de-DE')).toBe('de');
  });

  it('normalizeLanguage(pt) => pt-BR', () => {
    expect(normalizeLanguage('pt')).toBe('pt-BR');
  });

  it('normalizeLanguage(zh) => zh-CN', () => {
    expect(normalizeLanguage('zh')).toBe('zh-CN');
  });

  it('normalizeLanguage(ar-EG) => ar', () => {
    expect(normalizeLanguage('ar-EG')).toBe('ar');
  });
});
