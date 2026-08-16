export function createPwaOptions() {
  const pwaDevEnabled = process.env.PWA_DEV === 'true';

  return {
    srcDir: 'src',
    filename: 'serviceWorker.js',
    strategies: 'injectManifest',
    registerType: 'autoUpdate',
    injectRegister: 'auto',
    manifest: {
      name: 'VYBE',
      short_name: 'VYBE',
      start_url: '/feed',
      scope: '/',
      display: 'standalone',
      theme_color: '#6366f1',
      background_color: '#0b1020',
      icons: [
        {
          src: '/pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: '/pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'maskable',
        },
        {
          src: '/pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
        },
        {
          src: '/pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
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
      globIgnores: ['**/*.map'],
    },
    includeAssets: ['offline.html', 'pwa-192x192.png', 'pwa-512x512.png', 'masked-icon.svg'],
  };
}
