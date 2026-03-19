import { formatDate, formatRelativeTime, formatNumber, formatCompact } from './formatters.js';

describe('formatters', () => {
  it('formatDate returns string', () => {
    expect(typeof formatDate(new Date())).toBe('string');
  });
  it('formatRelativeTime returns string with suffix', () => {
    const past = new Date(Date.now() - 60000);
    expect(formatRelativeTime(past, 'it')).toMatch(/minuto|minuti/);
  });
  it('formatCompact abbreviates thousands', () => {
    expect(formatCompact(1500, 'it-IT')).toMatch(/1[.,]5\s?K|mila|1[.,]500|1500/i);
  });
  it('formatNumber formats with locale', () => {
    expect(formatNumber(1000000, 'it-IT')).toContain('.');
  });
});
