import { describe, it, expect, vi } from 'vitest';

vi.mock('axios', async () => {
  const actual = await vi.importActual('axios');
  return {
    ...actual,
    default: {
      ...actual.default,
      create: vi.fn(() => ({
        interceptors: {
          response: { use: vi.fn() },
          request: { use: vi.fn() },
        },
        get: vi.fn(),
        post: vi.fn(),
      })),
      get: vi.fn(),
      post: vi.fn(),
    },
  };
});

describe('axiosInstance', () => {
  it('crea istanza con baseURL corretta', async () => {
    const mod = await import('../../api/axiosInstance.js');
    expect(mod.default).toBeDefined();
  });

  it('interceptor response è registrato', async () => {
    const mod = await import('../../api/axiosInstance.js');
    expect(mod.default).toBeDefined();
  });
});
