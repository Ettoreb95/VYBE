export const config = {
  serverUrl: import.meta.env.VITE_API_URL || '/api/v1',
  authEnabled:
    import.meta.env.VITE_AUTH_ENABLED == null
      ? true
      : String(import.meta.env.VITE_AUTH_ENABLED).toLowerCase() === 'true',
};
