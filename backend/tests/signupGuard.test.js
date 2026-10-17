import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import {
  verifySignupAntiBot,
  verifyTurnstile,
  verifyEmailDeliverability,
} from '../middlewares/signupGuard.js';

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_FETCH = global.fetch;

const setEnv = (vars) => {
  for (const [k, v] of Object.entries(vars)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
};

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

const mockReq = (body = {}, headers = {}) => ({
  body,
  ip: '127.0.0.1',
  get: (name) => headers[String(name).toLowerCase()],
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  global.fetch = ORIGINAL_FETCH;
});

describe('verifySignupAntiBot (honeypot + timing)', () => {
  beforeEach(() =>
    setEnv({
      NODE_ENV: 'development',
      DISABLE_SIGNUP_GUARD: undefined,
      SIGNUP_MIN_FILL_MS: undefined,
    }),
  );

  it('blocca la richiesta quando il honeypot è compilato', () => {
    const res = mockRes();
    const next = jest.fn();
    verifySignupAntiBot(mockReq({ hp: 'http://spam.example', formStartedAt: 0 }), res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'BOT_DETECTED' }));
  });

  it('blocca il form compilato troppo velocemente', () => {
    const res = mockRes();
    const next = jest.fn();
    verifySignupAntiBot(mockReq({ hp: '', formStartedAt: Date.now() - 200 }), res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'BOT_DETECTED' }));
  });

  it('consente il passaggio a un utente plausibile', () => {
    const next = jest.fn();
    verifySignupAntiBot(mockReq({ hp: '', formStartedAt: Date.now() - 10000 }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  it('salta i controlli quando NODE_ENV=test', () => {
    setEnv({ NODE_ENV: 'test' });
    const next = jest.fn();
    verifySignupAntiBot(mockReq({ hp: 'spam' }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  it('DISABLE_SIGNUP_GUARD disattiva il controllo', () => {
    setEnv({ NODE_ENV: 'development', DISABLE_SIGNUP_GUARD: 'true' });
    const next = jest.fn();
    verifySignupAntiBot(mockReq({ hp: 'spam' }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });
});

describe('verifyTurnstile', () => {
  beforeEach(() =>
    setEnv({
      NODE_ENV: 'development',
      DISABLE_SIGNUP_GUARD: undefined,
      DISABLE_CAPTCHA: undefined,
      TURNSTILE_SECRET_KEY: undefined,
    }),
  );

  it('salta la verifica se la secret non è configurata', async () => {
    const next = jest.fn();
    await verifyTurnstile(mockReq({}), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  it('risponde 400 CAPTCHA_REQUIRED se manca il token', async () => {
    setEnv({ TURNSTILE_SECRET_KEY: 'secret' });
    const res = mockRes();
    const next = jest.fn();
    await verifyTurnstile(mockReq({}), res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'CAPTCHA_REQUIRED' }));
  });

  it('risponde 400 CAPTCHA_FAILED se Cloudflare rifiuta il token', async () => {
    setEnv({ TURNSTILE_SECRET_KEY: 'secret' });
    global.fetch = jest.fn().mockResolvedValue({
      json: async () => ({ success: false, 'error-codes': ['invalid-input-response'] }),
    });
    const res = mockRes();
    const next = jest.fn();
    await verifyTurnstile(mockReq({ turnstileToken: 'tok' }), res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'CAPTCHA_FAILED' }));
  });

  it('consente il passaggio se Cloudflare conferma il token', async () => {
    setEnv({ TURNSTILE_SECRET_KEY: 'secret' });
    global.fetch = jest.fn().mockResolvedValue({ json: async () => ({ success: true }) });
    const next = jest.fn();
    await verifyTurnstile(mockReq({ turnstileToken: 'tok' }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  it('fail-open su errore di rete verso Cloudflare', async () => {
    setEnv({ TURNSTILE_SECRET_KEY: 'secret' });
    global.fetch = jest.fn().mockRejectedValue(new Error('network'));
    const next = jest.fn();
    await verifyTurnstile(mockReq({ turnstileToken: 'tok' }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  it('DISABLE_CAPTCHA disattiva la verifica', async () => {
    setEnv({ TURNSTILE_SECRET_KEY: 'secret', DISABLE_CAPTCHA: 'true' });
    const next = jest.fn();
    await verifyTurnstile(mockReq({}), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });
});

describe('verifyEmailDeliverability', () => {
  beforeEach(() =>
    setEnv({
      NODE_ENV: 'development',
      DISABLE_SIGNUP_GUARD: undefined,
      DISABLE_EMAIL_DELIVERABILITY: undefined,
    }),
  );

  it('blocca i domini email temporanei', async () => {
    const res = mockRes();
    const next = jest.fn();
    await verifyEmailDeliverability(mockReq({ email: 'bot@mailinator.com' }), res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'EMAIL_DISPOSABLE', field: 'email' }),
    );
  });

  it('accetta i domini riservati ai test senza interrogare il DNS', async () => {
    const next = jest.fn();
    await verifyEmailDeliverability(mockReq({ email: 'user@example.com' }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  it('salta il controllo se l’email non è presente', async () => {
    const next = jest.fn();
    await verifyEmailDeliverability(mockReq({}), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  it('DISABLE_EMAIL_DELIVERABILITY disattiva il controllo', async () => {
    setEnv({ DISABLE_EMAIL_DELIVERABILITY: 'true' });
    const next = jest.fn();
    await verifyEmailDeliverability(mockReq({ email: 'bot@mailinator.com' }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });
});
