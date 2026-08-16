import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createPwaOptions } from '../../pwa.config.js';

describe('pwa.config', () => {
  const original = process.env.PWA_DEV;

  beforeEach(() => {
    delete process.env.PWA_DEV;
  });

  afterEach(() => {
    if (original === undefined) delete process.env.PWA_DEV;
    else process.env.PWA_DEV = original;
  });

  it('disabilita PWA in dev per default', () => {
    const opts = createPwaOptions();
    expect(opts.devOptions.enabled).toBe(false);
  });

  it('abilita PWA in dev quando PWA_DEV=true', () => {
    process.env.PWA_DEV = 'true';
    const opts = createPwaOptions();
    expect(opts.devOptions.enabled).toBe(true);
    expect(opts.devOptions.type).toBe('module');
  });
});
