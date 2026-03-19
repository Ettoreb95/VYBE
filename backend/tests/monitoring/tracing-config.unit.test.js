/**
 * @jest-environment node
 */
import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

describe('withSpan helper', () => {
  let setStatusCalls;
  let recordExceptionCalls;

  beforeEach(() => {
    setStatusCalls = [];
    recordExceptionCalls = [];
    jest.resetModules();
  });

  afterEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('esegue fn e ritorna il valore con status OK', async () => {
    const mockSpan = {
      setStatus: jest.fn((s) => setStatusCalls.push(s)),
      recordException: jest.fn((e) => recordExceptionCalls.push(e)),
      setAttribute: jest.fn(),
      end: jest.fn(),
    };
    const mockTracer = {
      startActiveSpan: (name, cb) => cb(mockSpan),
    };
    jest.unstable_mockModule('@opentelemetry/api', () => ({
      trace: { getTracer: () => mockTracer },
      SpanStatusCode: { OK: 'OK', ERROR: 'ERROR' },
    }));

    const { withSpan } = await import('../../monitoring/tracing-config.js');
    const res = await withSpan('test.operation', async () => {
      return 42;
    });
    expect(res).toBe(42);
    expect(setStatusCalls.find((c) => c.code === 'OK')).toBeDefined();
    expect(recordExceptionCalls.length).toBe(0);
  });

  it('marca lo span come errore e rilancia', async () => {
    const mockSpan = {
      setStatus: jest.fn((s) => setStatusCalls.push(s)),
      recordException: jest.fn((e) => recordExceptionCalls.push(e)),
      setAttribute: jest.fn(),
      end: jest.fn(),
    };
    const mockTracer = {
      startActiveSpan: (name, cb) => cb(mockSpan),
    };
    jest.unstable_mockModule('@opentelemetry/api', () => ({
      trace: { getTracer: () => mockTracer },
      SpanStatusCode: { OK: 'OK', ERROR: 'ERROR' },
    }));

    const { withSpan } = await import('../../monitoring/tracing-config.js');
    await expect(
      withSpan('test.operation', async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(setStatusCalls.find((c) => c.code === 'ERROR')).toBeDefined();
    expect(recordExceptionCalls.length).toBeGreaterThanOrEqual(1);
  });
});
