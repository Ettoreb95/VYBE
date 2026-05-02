export function createPwaOptions() {
  const pwaDevEnabled = process.env.PWA_DEV === 'true';

  return {
    srcDir: 'src',
    filename: 'serviceWorker.js',
    strategies: 'injectManifest',
    registerType: 'autoUpdate',
    injectRegister: 'auto',
    manifest: false,
    devOptions: {
      enabled: pwaDevEnabled,
      type: 'module',
    },
    injectManifest: {
      globPatterns: ['**/*.{js,css,html,ico,png,svg,webp}'],
    },
  };
}
