#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');

const ENV_FILES = [
  path.join(repoRoot, 'backend', '.env'),
  path.join(repoRoot, 'backend', '.env.production'),
  path.join(repoRoot, 'frontend', '.env'),
  path.join(repoRoot, 'frontend', '.env.production'),
  path.join(repoRoot, '.env'),
  path.join(repoRoot, '.env.production'),
];

const TRUE_VALUES = new Set(['1', 'true', 'yes', 'on']);

const MIN_LENGTHS = {
  JWT_ACCESS_SECRET: 32,
  JWT_REFRESH_SECRET: 32,
  JWT_SECRET: 32,
  LOG_IP_SALT: 32,
};

const INTEGER_VARS = {
  PORT: 'PORT must be an integer TCP port.',
  REDIS_PORT: 'REDIS_PORT must be an integer.',
  SMTP_PORT: 'SMTP_PORT must be an integer.',
  BREVO_SMTP_PORT: 'BREVO_SMTP_PORT must be an integer.',
  ACCESS_TOKEN_EXPIRY: 'ACCESS_TOKEN_EXPIRY must be an integer number of seconds.',
  REFRESH_TOKEN_EXPIRY: 'REFRESH_TOKEN_EXPIRY must be an integer number of seconds.',
  TOKEN_EXPIRY_HOURS: 'TOKEN_EXPIRY_HOURS must be an integer number of hours.',
  RESET_TOKEN_EXPIRY_MINUTES: 'RESET_TOKEN_EXPIRY_MINUTES must be an integer number of minutes.',
  MAX_IMAGE_SIZE_MB: 'MAX_IMAGE_SIZE_MB must be an integer number of megabytes.',
  MAX_VIDEO_SIZE_MB: 'MAX_VIDEO_SIZE_MB must be an integer number of megabytes.',
  MESSAGE_UPLOAD_MAX_BYTES: 'MESSAGE_UPLOAD_MAX_BYTES must be an integer number of bytes.',
  FEED_CACHE_TTL: 'FEED_CACHE_TTL must be an integer number of seconds.',
  UNLEASH_REFRESH_SECONDS: 'UNLEASH_REFRESH_SECONDS must be an integer number of seconds.',
  UNLEASH_METRICS_SECONDS: 'UNLEASH_METRICS_SECONDS must be an integer number of seconds.',
};

function isNonEmpty(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function normalizeBoolean(value, defaultValue = false) {
  if (!isNonEmpty(value)) return defaultValue;
  return TRUE_VALUES.has(String(value).trim().toLowerCase());
}

function parseEnvLine(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;

  const normalized = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
  const eqIndex = normalized.indexOf('=');
  if (eqIndex === -1) return null;

  const key = normalized.slice(0, eqIndex).trim();
  if (!key) return null;

  let raw = normalized.slice(eqIndex + 1).trim();
  if (!raw) return { key, value: '' };

  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'")) ||
    (raw.startsWith('`') && raw.endsWith('`'))
  ) {
    return { key, value: raw.slice(1, -1) };
  }

  const commentIndex = raw.indexOf(' #');
  if (commentIndex !== -1) {
    raw = raw.slice(0, commentIndex).trimEnd();
  }

  return { key, value: raw };
}

function loadEnvFiles(targetEnv = process.env) {
  for (const filePath of ENV_FILES) {
    if (!fs.existsSync(filePath)) continue;

    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split(/\r?\n/);
    for (const line of lines) {
      const parsed = parseEnvLine(line);
      if (!parsed) continue;
      if (targetEnv[parsed.key] == null || targetEnv[parsed.key] === '') {
        targetEnv[parsed.key] = parsed.value;
      }
    }
  }

  return targetEnv;
}

function detectEmailProvider(env) {
  const explicit = String(env.EMAIL_PROVIDER || '')
    .trim()
    .toLowerCase()
    .replace('_', '-');
  if (explicit) return explicit;
  if (isNonEmpty(env.BREVO_API_KEY) || isNonEmpty(env.BREVO_SMTP_KEY)) return 'brevo';
  if (isNonEmpty(env.SMTP_HOST) || isNonEmpty(env.BREVO_SMTP_HOST)) return 'smtp';
  return 'resend';
}

function isIntegerString(value) {
  return /^-?\d+$/.test(String(value).trim());
}

function validateEnv(inputEnv = process.env, options = {}) {
  const env = options.loadFromFiles === false ? inputEnv : loadEnvFiles(inputEnv);
  const problems = [];

  const addProblem = (key, reason) => {
    problems.push({ key, reason });
  };

  const requireVar = (key, reason) => {
    if (!isNonEmpty(env[key])) addProblem(key, reason);
  };

  const requireAll = (keys, reason) => {
    keys.forEach((key) => requireVar(key, reason));
  };

  const requireOneOf = (keys, reason) => {
    if (!keys.some((key) => isNonEmpty(env[key]))) {
      addProblem(keys.join(' | '), reason);
    }
  };

  const requireTogether = (keys, reason) => {
    const present = keys.filter((key) => isNonEmpty(env[key]));
    if (present.length > 0 && present.length !== keys.length) {
      keys.filter((key) => !isNonEmpty(env[key])).forEach((key) => addProblem(key, reason));
    }
  };

  const requireIntegerIfSet = (key, reason) => {
    if (isNonEmpty(env[key]) && !isIntegerString(env[key])) {
      addProblem(key, reason);
    }
  };

  requireVar('NODE_ENV', 'Set NODE_ENV explicitly to production, development, or test.');

  const nodeEnv = String(env.NODE_ENV || '').trim().toLowerCase();
  const isTest = nodeEnv === 'test';
  const redisDisabled = normalizeBoolean(env.REDIS_DISABLED, false);
  const emailQueueEnabled = normalizeBoolean(env.EMAIL_QUEUE_ENABLED, false);
  const redisSocketAdapter = normalizeBoolean(env.REDIS_SOCKET_ADAPTER, false);
  const emailProvider = detectEmailProvider(env);

  if (isNonEmpty(env.NODE_ENV) && !['production', 'development', 'test'].includes(nodeEnv)) {
    addProblem('NODE_ENV', 'Use one of: production, development, test.');
  }

  if (!isTest) {
    requireAll(
      ['MONGO_URI', 'CORS_ORIGIN', 'FRONTEND_URL', 'BACKEND_URL'],
      'Required for the backend HTTP server in non-test environments.',
    );
    requireOneOf(
      ['JWT_ACCESS_SECRET', 'JWT_SECRET'],
      'Provide JWT_ACCESS_SECRET for new deployments or JWT_SECRET only as a legacy fallback.',
    );
    requireVar(
      'JWT_REFRESH_SECRET',
      'Required for refresh-token signing and session rotation in non-test environments.',
    );
    requireVar(
      'MASTER_ENCRYPTION_KEY',
      'Required for message and field encryption. Generate exactly 64 hex chars with: openssl rand -hex 32',
    );
    requireVar(
      'LOG_IP_SALT',
      'Required for deterministic hashing of IPs and sensitive identifiers. Generate with: openssl rand -hex 32',
    );
  }

  for (const [key, minLength] of Object.entries(MIN_LENGTHS)) {
    if (isNonEmpty(env[key]) && String(env[key]).trim().length < minLength) {
      addProblem(
        key,
        `Too short (${String(env[key]).trim().length}). Minimum recommended length: ${minLength} characters.`,
      );
    }
  }

  if (
    isNonEmpty(env.MASTER_ENCRYPTION_KEY) &&
    !/^[a-f0-9]{64}$/i.test(String(env.MASTER_ENCRYPTION_KEY).trim())
  ) {
    addProblem(
      'MASTER_ENCRYPTION_KEY',
      'Use exactly 64 hex chars. Generate with: openssl rand -hex 32',
    );
  }

  Object.entries(INTEGER_VARS).forEach(([key, reason]) => requireIntegerIfSet(key, reason));

  if (!['smtp', 'resend', 'brevo', 'brevo-api'].includes(emailProvider)) {
    addProblem('EMAIL_PROVIDER', 'Use "resend", "smtp", or "brevo".');
  }

  if (!isTest && emailProvider === 'smtp') {
    requireVar('EMAIL_FROM', 'Required when EMAIL_PROVIDER=smtp.');
    const smtpSet = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'];
    const brevoSet = ['BREVO_SMTP_HOST', 'BREVO_SMTP_PORT', 'BREVO_SMTP_USER', 'BREVO_SMTP_KEY'];
    const hasFullSmtpSet = smtpSet.every((key) => isNonEmpty(env[key]));
    const hasFullBrevoSet = brevoSet.every((key) => isNonEmpty(env[key]));
    if (!hasFullSmtpSet && !hasFullBrevoSet) {
      addProblem(
        'SMTP_HOST | BREVO_SMTP_HOST',
        'Required when EMAIL_PROVIDER=smtp. Provide either the SMTP_* set or the BREVO_SMTP_* set.',
      );
    }
  }

  if (!isTest && emailProvider === 'resend') {
    requireAll(
      ['EMAIL_FROM', 'RESEND_API_KEY'],
      'Required when EMAIL_PROVIDER=resend.',
    );
  }

  if (!isTest && ['brevo', 'brevo-api'].includes(emailProvider)) {
    requireVar('EMAIL_FROM', 'Required when EMAIL_PROVIDER=brevo.');
    requireOneOf(
      ['BREVO_API_KEY', 'BREVO_SMTP_KEY'],
      'Required when EMAIL_PROVIDER=brevo. Prefer BREVO_API_KEY; BREVO_SMTP_KEY is accepted only as a fallback secret.',
    );
  }

  if (!isTest && !redisDisabled) {
    requireAll(
      ['REDIS_HOST', 'REDIS_PORT', 'REDIS_PASSWORD'],
      'Required when Redis-backed queues, cache, or workers are enabled.',
    );
  }

  if (emailQueueEnabled && redisDisabled) {
    addProblem(
      'EMAIL_QUEUE_ENABLED',
      'EMAIL_QUEUE_ENABLED=true requires Redis. Set REDIS_DISABLED=false and configure Redis credentials.',
    );
  }

  if (redisSocketAdapter && redisDisabled) {
    addProblem(
      'REDIS_SOCKET_ADAPTER',
      'REDIS_SOCKET_ADAPTER=true requires Redis. Set REDIS_DISABLED=false and configure Redis credentials.',
    );
  }

  if (isNonEmpty(env.REDIS_SENTINEL_HOSTS)) {
    requireVar(
      'REDIS_SENTINEL_NAME',
      'Set the Redis Sentinel master name when REDIS_SENTINEL_HOSTS is configured.',
    );
  }

  requireTogether(
    ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    'Set both Google OAuth variables together or leave both empty.',
  );
  requireTogether(
    ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'],
    'Set both GitHub OAuth variables together or leave both empty.',
  );
  requireTogether(
    ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'],
    'Set all VAPID variables together to enable Web Push.',
  );
  requireTogether(
    ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'],
    'Set the full Cloudinary triplet together or use CLOUDINARY_URL.',
  );
  requireTogether(
    ['INTERNAL_PYTHON_SECRET', 'INTERNAL_PYTHON_TOKEN'],
    'Set both internal Python auth variables together or leave both empty.',
  );
  requireTogether(
    ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'],
    'Set the full SMTP credential set together or leave it fully empty.',
  );
  requireTogether(
    ['BREVO_SMTP_HOST', 'BREVO_SMTP_PORT', 'BREVO_SMTP_USER', 'BREVO_SMTP_KEY'],
    'Set the full Brevo SMTP fallback set together or leave it fully empty.',
  );
  requireTogether(
    ['MEILI_HOST', 'MEILI_MASTER_KEY'],
    'Set both Meilisearch variables together or leave both empty.',
  );
  requireTogether(
    ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'],
    'Set both Telegram alerting variables together or leave both empty.',
  );

  if (problems.length > 0) {
    const lines = [
      `Environment validation failed with ${problems.length} issue(s):`,
      ...problems.map(({ key, reason }) => `- ${key}: ${reason}`),
      '',
      'Populate the missing values through the deployment platform or a non-committed env file before starting the server.',
    ];
    const error = new Error(lines.join('\n'));
    error.problems = problems;
    throw error;
  }

  return true;
}

function main() {
  try {
    validateEnv(process.env);
    console.log('[env] Validation passed');
  } catch (error) {
    console.error(error.message || String(error));
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  ENV_FILES,
  loadEnvFiles,
  validateEnv,
};
