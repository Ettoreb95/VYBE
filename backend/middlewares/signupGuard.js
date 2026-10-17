import logger from '../utils/logger.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import { checkEmailDeliverability, getEmailDomain } from '../utils/emailGuard.js';

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const DEFAULT_MIN_FILL_MS = 2500;

const flagOn = (name) => String(process.env[name] || '').toLowerCase() === 'true';

const isGuardDisabled = () => flagOn('DISABLE_SIGNUP_GUARD');

const reject = (res, status, code, message, field = null) =>
  res.status(status).json({ success: false, message, code, ...(field ? { field } : {}) });

/**
 * Anti-bot "silenzioso": honeypot + tempo minimo di compilazione.
 * Nessuna chiamata di rete, quindi va eseguito prima dei validator.
 */
export const verifySignupAntiBot = (req, res, next) => {
  if (isGuardDisabled() || process.env.NODE_ENV === 'test') return next();

  const body = req.body || {};

  // Campo nascosto: un utente reale non lo vede né lo compila.
  const honeypot = body.hp ?? body.website ?? body.company;
  if (typeof honeypot === 'string' && honeypot.trim() !== '') {
    logger.warn('[ANTIBOT] honeypot compilato: signup scartato');
    return reject(res, 400, ErrorCodes.BOT_DETECTED, 'Richiesta non valida.');
  }

  const minMs = Number(process.env.SIGNUP_MIN_FILL_MS || DEFAULT_MIN_FILL_MS);
  const startedAt = Number(body.formStartedAt);
  if (Number.isFinite(startedAt) && startedAt > 0 && Number.isFinite(minMs) && minMs > 0) {
    const elapsed = Date.now() - startedAt;
    // Tempo negativo o troppo breve = compilazione non umana.
    if (elapsed >= 0 && elapsed < minMs) {
      logger.warn(`[ANTIBOT] signup compilato in ${elapsed}ms (< ${minMs}ms): scartato`);
      return reject(res, 400, ErrorCodes.BOT_DETECTED, 'Richiesta non valida.');
    }
  }

  return next();
};

/**
 * Verifica server-side del token Cloudflare Turnstile.
 * Attiva solo se TURNSTILE_SECRET_KEY è configurata.
 */
export const verifyTurnstile = async (req, res, next) => {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (
    !secret ||
    isGuardDisabled() ||
    flagOn('DISABLE_CAPTCHA') ||
    process.env.NODE_ENV === 'test'
  ) {
    return next();
  }

  const body = req.body || {};
  const token = body.turnstileToken || body.cfTurnstileResponse || req.get('x-turnstile-token');
  if (!token || typeof token !== 'string') {
    return reject(
      res,
      400,
      ErrorCodes.CAPTCHA_REQUIRED,
      'Verifica anti-bot mancante. Ricarica la pagina e riprova.',
    );
  }

  try {
    const params = new URLSearchParams({ secret, response: token });
    if (req.ip) params.append('remoteip', req.ip);

    const response = await fetch(TURNSTILE_VERIFY_URL, { method: 'POST', body: params });
    const data = await response.json().catch(() => null);

    if (!data?.success) {
      logger.warn(`[TURNSTILE] verifica fallita: ${JSON.stringify(data?.['error-codes'] || [])}`);
      return reject(
        res,
        400,
        ErrorCodes.CAPTCHA_FAILED,
        'Verifica anti-bot non superata. Riprova.',
      );
    }
    return next();
  } catch (err) {
    // Fail-open: un problema di rete verso Cloudflare non deve bloccare le registrazioni.
    logger.warn(`[TURNSTILE] errore di verifica: ${err?.message || String(err)}`);
    return next();
  }
};

/**
 * Blocca domini email temporanei e domini che non possono ricevere posta.
 * Va eseguito dopo la validazione, così l'email è già normalizzata.
 */
export const verifyEmailDeliverability = async (req, res, next) => {
  if (
    isGuardDisabled() ||
    flagOn('DISABLE_EMAIL_DELIVERABILITY') ||
    process.env.NODE_ENV === 'test'
  ) {
    return next();
  }

  const email = req.body?.email;
  if (!email || typeof email !== 'string') return next();

  try {
    const result = await checkEmailDeliverability(email);
    if (!result.ok) {
      logger.warn(
        `[EMAIL-GUARD] signup rifiutato (${result.code}) per dominio ${getEmailDomain(email)}`,
      );
      return reject(res, 400, result.code, result.message, result.field);
    }
    return next();
  } catch (err) {
    logger.warn(`[EMAIL-GUARD] verifica deliverability fallita: ${err?.message || String(err)}`);
    return next();
  }
};

export default { verifySignupAntiBot, verifyTurnstile, verifyEmailDeliverability };
