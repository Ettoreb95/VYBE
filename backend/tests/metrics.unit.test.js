/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import {
  register,
  httpRequestTotal,
  httpRequestDuration,
  cacheHits,
  cacheMisses,
} from '../utils/metrics.js';

describe('Metrics utilities', () => {
  it('should register and update counters', async () => {
    httpRequestTotal.inc({ method: 'GET', route: '/test', status_code: '200' }, 1);
    cacheHits.inc();
    cacheMisses.inc(2);

    const metricsText = await register.metrics();
    expect(metricsText).toContain('http_requests_total');
    expect(metricsText).toContain('cache_hits_total');
    expect(metricsText).toContain('cache_misses_total');
  });

  it('should observe request duration histogram', async () => {
    httpRequestDuration.observe({ method: 'GET', route: '/test', status_code: '200' }, 123);
    const metricsText = await register.metrics();
    expect(metricsText).toContain('http_request_duration_ms_bucket');
  });
});
