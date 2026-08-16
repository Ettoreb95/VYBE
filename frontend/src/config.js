export const config = {
  serverUrl: import.meta.env.VITE_API_URL || '/api/v1',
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
};
