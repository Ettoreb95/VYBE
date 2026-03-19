import { describe, it, expect } from 'vitest';
import client from '@/api/client';
import { config } from '@/config';

describe('axios client configuration', () => {
  it('uses configured baseURL and withCredentials', () => {
    expect(client.defaults.baseURL).toBe(config.serverUrl);
    expect(client.defaults.withCredentials).toBe(true);
  });
});
