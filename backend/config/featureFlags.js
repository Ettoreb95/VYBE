import crypto from 'crypto';

let unleashClient = null;
let started = false;
let ready = false;

const unleashUrl = String(process.env.UNLEASH_URL || '').trim();
const localDefaultTrueFlags = new Set(
  String(process.env.FEATURE_FLAGS_DEFAULT_TRUE || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);

async function lazyInit() {
  if (unleashClient) return unleashClient;
  if (!unleashUrl) return null;
  // Dynamically import to play nice with ESM/CJS interop
  const mod = await import('unleash-client');
  const UnleashCtor = mod.Unleash || mod.default || mod;

  const url = unleashUrl;
  const appName = process.env.UNLEASH_APP_NAME || 'vybe-backend';
  const instanceId =
    process.env.UNLEASH_INSTANCE_ID || `vybe-${crypto.randomBytes(4).toString('hex')}`;
  const headers = {};
  if (process.env.UNLEASH_API_TOKEN) {
    headers.Authorization = process.env.UNLEASH_API_TOKEN;
  }

  unleashClient = new UnleashCtor({
    url,
    appName,
    instanceId,
    customHeaders: headers,
    refreshInterval: Number(process.env.UNLEASH_REFRESH_SECONDS || 15),
    metricsInterval: Number(process.env.UNLEASH_METRICS_SECONDS || 30),
    disableAutoStart: true,
  });

  unleashClient.on('ready', () => {
    ready = true;
  });
  unleashClient.on('error', () => {
    ready = false;
  });
  unleashClient.on('warn', () => {});
  return unleashClient;
}

async function ensureStarted() {
  if (!unleashClient) await lazyInit();
  if (!unleashClient) return;
  if (!started) {
    try {
      unleashClient.start();
      started = true;
    } catch {
      // Swallow to respect non-blocking startup
    }
  }
}

export async function isEnabled(flagName, context = {}) {
  try {
    if (!unleashUrl) return localDefaultTrueFlags.has(flagName);
    await ensureStarted();
    if (!unleashClient || !ready) return false;
    // unleash-client v5 supports default value as 3rd param; guard anyway
    if (typeof unleashClient.isEnabled === 'function') {
      return Boolean(unleashClient.isEnabled(flagName, context, false));
    }
    return false;
  } catch {
    return false;
  }
}

export const sampleFlags = ['new-feed-algorithm', 'python-recommendations-enabled'];
