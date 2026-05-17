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
      globPatterns: [
        'index.html',
        'registerSW.js',
        'assets/index-*.js',
        'assets/*-vendor-*.js',
        'assets/index-*.css',
        '**/*.{ico,png,svg,webp,json,txt,xml}',
      ],
    },
  };
}
