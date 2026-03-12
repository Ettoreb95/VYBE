/**
 * @jest-environment node
 */
import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import https from 'https';

describe('alerting utils (Telegram)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.resetModules();
  });

  afterEach(() => {
    // restore env and spies
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
  });

  it('sendTelegramMessage non crasha se BOT_TOKEN non è settato', async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_CHAT_ID;

    const mod = await import('../utils/alerting.js');
    await expect(mod.alertCritical('Test', 'No token set', 'cid-1')).resolves.toBeUndefined();
  });

  it('alertCritical formato messaggio corretto', async () => {
    process.env.TELEGRAM_BOT_TOKEN = 'dummy';
    process.env.TELEGRAM_CHAT_ID = '12345';
    process.env.NODE_ENV = 'test';

    const getSpy = jest.spyOn(https, 'get').mockImplementation((url, cb) => {
      // Simula risposta HTTP
      if (typeof cb === 'function') {
        cb({ resume: () => {} });
      }
      return { on: () => {} };
    });

    const { alertCritical } = await import('../utils/alerting.js');
    await alertCritical('Test Alert', 'Verifica funzionamento', 'test-correlation-id');

    expect(getSpy).toHaveBeenCalledTimes(1);
    const calledUrl = new URL(getSpy.mock.calls[0][0]);
    // Verifica base URL e parametri principali
    expect(calledUrl.hostname).toBe('api.telegram.org');
    expect(calledUrl.pathname).toBe('/botdummy/sendMessage');
    expect(calledUrl.searchParams.get('chat_id')).toBe('12345');
    const textParam = calledUrl.searchParams.get('text');
    const decoded = decodeURIComponent(textParam);
    expect(decoded).toContain('VYBE CRITICAL');
    expect(decoded).toContain('*Test Alert*');
    expect(decoded).toContain('Verifica funzionamento');
    expect(decoded).toContain('CorrelationId: `test-correlation-id`');
    expect(decoded).toContain('Env: test');
    expect(decoded).toContain('Time: ');
  });
});
