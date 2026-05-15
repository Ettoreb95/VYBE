import { describe, it, expect } from 'vitest';
import { applyFeedLayout, getStoredFeedLayout, normalizeFeedLayout } from './feedLayout';

describe('feedLayout utils', () => {
  it('normalizeFeedLayout → normalizza valori e fallback a card', () => {
    expect(normalizeFeedLayout('list')).toBe('list');
    expect(normalizeFeedLayout('LIST')).toBe('list');
    expect(normalizeFeedLayout('card')).toBe('card');
    expect(normalizeFeedLayout('unknown')).toBe('card');
    expect(normalizeFeedLayout('')).toBe('card');
  });

  it('applyFeedLayout → setta data-feed-layout e salva in localStorage', () => {
    localStorage.removeItem('vybe:feedLayout');
    document.documentElement.removeAttribute('data-feed-layout');

    const res = applyFeedLayout('list');
    expect(res.ok).toBe(true);
    expect(res.layout).toBe('list');
    expect(document.documentElement.getAttribute('data-feed-layout')).toBe('list');
    expect(localStorage.getItem('vybe:feedLayout')).toBe('list');
    expect(getStoredFeedLayout()).toBe('list');
  });

  it('applyFeedLayout → normalizza in card se valore non valido', () => {
    localStorage.removeItem('vybe:feedLayout');
    document.documentElement.removeAttribute('data-feed-layout');

    const res = applyFeedLayout('nope');
    expect(res.layout).toBe('card');
    expect(document.documentElement.getAttribute('data-feed-layout')).toBe('card');
    expect(localStorage.getItem('vybe:feedLayout')).toBe('card');
  });
});
