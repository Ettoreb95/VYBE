import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import client from '@/api/client';

describe('axios client CSRF & refresh interceptors', () => {
  let previousAdapter;

  beforeEach(() => {
    previousAdapter = client.defaults.adapter;
  });

  afterEach(() => {
    // ripristina adapter originale e pulisci mock
    client.defaults.adapter = previousAdapter;
    vi.restoreAllMocks();
    // cancella cookie CSRF
    document.cookie =
      'csrf-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;';
  });

  it('POST include header x-csrf-token quando presente nel cookie', async () => {
    document.cookie = 'csrf-token=abc123; path=/;';
    let lastConfig;
    client.defaults.adapter = async (config) => {
      lastConfig = config;
      return {
        data: { ok: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    await client.post('/any', { foo: 'bar' });
    expect(lastConfig?.headers?.['x-csrf-token']).toBe('abc123');
  });

  it('GET non include header x-csrf-token', async () => {
    document.cookie = 'csrf-token=xyz; path=/;';
    let lastConfig;
    client.defaults.adapter = async (config) => {
      lastConfig = config;
      return {
        data: { ok: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    await client.get('/any');
    expect(lastConfig?.headers?.['x-csrf-token']).toBeUndefined();
  });

  it('401 scatena refresh e retry della richiesta originale', async () => {
    // mock del refresh
    const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({ status: 200 });

    let callCount = 0;
    client.defaults.adapter = async (config) => {
      if (callCount++ === 0) {
        const error = new Error('Unauthorized');
        error.config = config;
        error.response = { status: 401 };
        // simula AxiosError
        error.isAxiosError = true;
        error.toJSON = () => ({});
        return Promise.reject(error);
      }
      return {
        data: { ok: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    const res = await client.get('/protected');
    expect(res.status).toBe(200);
    expect(postSpy).toHaveBeenCalledTimes(1);
    // URL di refresh termina con /auth/refresh
    expect(postSpy.mock.calls[0][0]).toMatch(/\/auth\/refresh$/);
    expect(callCount).toBe(2);
  });
});

