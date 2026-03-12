/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import { initMonitoring, captureException } from '../utils/monitoring.js';

describe('monitoring utils (mock)', () => {
  it('initMonitoring should run without throwing', () => {
    expect(() => initMonitoring({})).not.toThrow();
  });

  it('captureException should run without throwing', () => {
    expect(() => captureException(new Error('test'))).not.toThrow();
  });
});
