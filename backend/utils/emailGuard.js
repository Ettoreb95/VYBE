import dns from 'node:dns/promises';
import { cache } from '../config/redis.js';
import logger from './logger.js';

/**
 * Domini email temporanei / usa-e-getta più diffusi.
 * La lista è volutamente statica (nessuna dipendenza esterna) e può essere
 * estesa a runtime tramite la env DISPOSABLE_EMAIL_DOMAINS (separata da virgole).
 */
const DISPOSABLE_DOMAINS = new Set([
  '0-mail.com',
  '10minutemail.com',
  '10minutemail.net',
  '20minutemail.com',
  '33mail.com',
  'armyspy.com',
  'cuvox.de',
  'dayrep.com',
  'discard.email',
  'discardmail.com',
  'dispostable.com',
  'dropmail.me',
  'einrot.com',
  'email-temp.com',
  'emailfake.com',
  'emailondeck.com',
  'fake-mail.net',
  'fakeinbox.com',
  'fleckens.hu',
  'generator.email',
  'getairmail.com',
  'getnada.com',
  'getonemail.com',
  'grr.la',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'gustr.com',
  'harakirimail.com',
  'inboxkitten.com',
  'jetable.org',
  'jourrapide.com',
  'mail-temporaire.fr',
  'mailcatch.com',
  'maildrop.cc',
  'maileater.com',
  'mailexpire.com',
  'mailforspam.com',
  'mailinator.com',
  'mailinator.net',
  'mailnesia.com',
  'mailsac.com',
  'mailslurp.com',
  'mailtemp.info',
  'mintemail.com',
  'moakt.com',
  'mohmal.com',
  'mytrashmail.com',
  'nada.email',
  'rhyta.com',
  'sharklasers.com',
  'spam.la',
  'spam4.me',
  'spamgourmet.com',
  'superrito.com',
  'teleworm.us',
  'temp-mail.io',
  'temp-mail.org',
  'tempail.com',
  'tempinbox.com',
  'tempmail.com',
  'tempmail.net',
  'tempmailo.com',
  'tempr.email',
  'throwaway.email',
  'throwawaymail.com',
  'trash-mail.com',
  'trashmail.com',
  'trashmail.de',
  'trbvm.com',
  'wegwerfemail.de',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'yopmail.org',
]);

// Domini riservati (RFC 2606/6761) usati da test, e2e e ambienti locali:
// non hanno record DNS reali, quindi la verifica MX va saltata.
const RESERVED_DOMAINS = new Set(['example.com', 'example.net', 'example.org', 'localhost']);
const RESERVED_TLDS = ['.local', '.test', '.invalid', '.example', '.localhost'];

const MEMORY_TTL_MS = 60 * 60 * 1000; // 1h
const memoryCache = new Map();

export const getEmailDomain = (email) => {
  if (typeof email !== 'string') return '';
  const at = email.lastIndexOf('@');
  if (at < 0) return '';
  return email
    .slice(at + 1)
    .trim()
    .toLowerCase();
};

const getExtraDisposableDomains = () =>
  String(process.env.DISPOSABLE_EMAIL_DOMAINS || '')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

export const isDisposableEmail = (email) => {
  const domain = getEmailDomain(email);
  if (!domain) return false;
  if (DISPOSABLE_DOMAINS.has(domain)) return true;

  const extras = getExtraDisposableDomains();
  if (extras.includes(domain)) return true;

  // Copre anche i sottodomini (es. inbox.yopmail.com)
  const all = [...DISPOSABLE_DOMAINS, ...extras];
  return all.some((base) => domain.endsWith(`.${base}`));
};

export const isReservedTestDomain = (domain) => {
  if (!domain) return false;
  if (RESERVED_DOMAINS.has(domain)) return true;
  return RESERVED_TLDS.some((tld) => domain === tld.slice(1) || domain.endsWith(tld));
};

/**
 * Verifica che il dominio possa ricevere posta: record MX oppure, in assenza,
 * record A (fallback implicito previsto dalla RFC 5321).
 * Fail-open sugli errori DNS transitori, fail-closed sui domini inesistenti.
 */
export const hasDeliverableMailbox = async (domain, resolver = dns) => {
  if (!domain) return false;

  const now = Date.now();
  const memo = memoryCache.get(domain);
  if (memo && memo.expiresAt > now) return memo.ok;

  const cacheKey = `emaildeliv:v1:${domain}`;
  const cached = await cache.get(cacheKey);
  if (cached && typeof cached.ok === 'boolean') {
    memoryCache.set(domain, { ok: cached.ok, expiresAt: now + MEMORY_TTL_MS });
    return cached.ok;
  }

  let ok;
  try {
    const mx = await resolver.resolveMx(domain);
    ok = Array.isArray(mx) && mx.length > 0;
    if (!ok) {
      const a = await resolver.resolve4(domain);
      ok = Array.isArray(a) && a.length > 0;
    }
  } catch (err) {
    const code = String(err?.code || '');
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN') {
      ok = false;
    } else {
      logger.warn(`[EMAIL-GUARD] DNS lookup fallito per ${domain}: ${code || err?.message}`);
      return true;
    }
  }

  memoryCache.set(domain, { ok, expiresAt: now + MEMORY_TTL_MS });
  await cache.set(cacheKey, { ok }, 3600);
  return ok;
};

export const checkEmailDeliverability = async (email) => {
  const domain = getEmailDomain(email);
  if (!domain) {
    return { ok: false, code: 'EMAIL_INVALID', message: 'Email non valida', field: 'email' };
  }

  if (isDisposableEmail(email)) {
    return {
      ok: false,
      code: 'EMAIL_DISPOSABLE',
      message: 'Le email temporanee non sono ammesse. Usa un indirizzo permanente.',
      field: 'email',
    };
  }

  if (isReservedTestDomain(domain)) return { ok: true };

  const deliverable = await hasDeliverableMailbox(domain);
  if (!deliverable) {
    return {
      ok: false,
      code: 'EMAIL_UNDELIVERABLE',
      message: 'Questo indirizzo non può ricevere email. Controlla il dominio.',
      field: 'email',
    };
  }

  return { ok: true };
};
