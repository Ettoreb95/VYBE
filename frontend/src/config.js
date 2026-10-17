const envServerUrl = String(import.meta.env.VITE_API_URL || '').trim();

const resolveServerUrl = () => {
  if (typeof window === 'undefined') {
    return envServerUrl || '/api/v1';
  }

  const { hostname, origin } = window.location;
  const isVercelHosted = /\.vercel\.app$/i.test(hostname);

  if (!isVercelHosted || !envServerUrl || !/^https?:\/\//i.test(envServerUrl)) {
    return envServerUrl || '/api/v1';
  }

  try {
    const apiOrigin = new URL(envServerUrl).origin;
    if (apiOrigin !== origin) {
      return '/api/v1';
    }
  } catch (_error) {
    return envServerUrl || '/api/v1';
  }

  return envServerUrl || '/api/v1';
};

export const config = {
  serverUrl: resolveServerUrl(),
  authEnabled:
    import.meta.env.VITE_AUTH_ENABLED == null
      ? true
      : String(import.meta.env.VITE_AUTH_ENABLED).toLowerCase() === 'true',
  enablePageAnalyzer:
    String(import.meta.env.VITE_ENABLE_PAGE_ANALYZER || '')
      .toLowerCase()
      .trim() === 'true',
  i18nPrefetch:
    import.meta.env.VITE_I18N_PREFETCH == null
      ? 'recent'
      : String(import.meta.env.VITE_I18N_PREFETCH)
          .toLowerCase()
          .trim(),
  // Cloudflare Turnstile: se vuota, il widget anti-bot non viene mostrato.
  turnstileSiteKey: String(import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim(),
};
