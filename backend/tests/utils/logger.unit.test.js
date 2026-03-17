/**
 * @jest-environment node
 */
import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

describe('logger with OpenTelemetry context', () => {
  const TRACE_ID = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  const SPAN_ID = 'bbbbbbbbbbbbbbbb';
  let originalLog;

  beforeEach(() => {
    originalLog = console.log;
    jest.resetModules();
  });

  afterEach(() => {
    console.log = originalLog;
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('stampa messaggio base e arricchisce payload con traceId/spanId', async () => {
    jest.unstable_mockModule('@opentelemetry/api', () => ({
      context: { active: () => ({}) },
      trace: {
        getSpan: () => ({
          spanContext: () => ({ traceId: TRACE_ID, spanId: SPAN_ID }),
        }),
      },
    }));

    const calls = [];
    console.log = (...args) => calls.push(args);

    const { default: logger } = await import('../../utils/logger.js');
    logger.info('hello', { foo: 'bar' });

    expect(calls.length).toBe(1);
    const [prefix, , maybePayload] = calls[0];
    const payload =
      typeof maybePayload === 'object'
        ? maybePayload
        : calls[0].find((a) => a && typeof a === 'object');
    expect(prefix).toContain('[INFO]');
    expect(prefix).toContain(`traceId=${TRACE_ID}`);
    expect(prefix).toContain(`spanId=${SPAN_ID}`);
    expect(payload.foo).toBe('bar');
    expect(payload.traceId).toBe(TRACE_ID);
    expect(payload.spanId).toBe(SPAN_ID);
  });
});
