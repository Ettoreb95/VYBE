import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath, URL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // Punta alla build CJS: la build ESM pubblicata da libsodium-wrappers(-sumo)
      // importa un file relativo non incluso nel pacchetto (risoluzione rotta).
      'libsodium-wrappers': fileURLToPath(
        new URL(
          './node_modules/libsodium-wrappers-sumo/dist/modules-sumo/libsodium-wrappers.js',
          import.meta.url,
        ),
      ),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setupTests.js'],
    css: false,
    coverage: {
      reporter: ['text', 'lcov', 'html'],
      // Thresholds aligned with current coverage levels
      thresholds:
        process.env.CI === 'true'
          ? {
              lines: 40,
              functions: 40,
              branches: 35,
              statements: 40,
            }
          : {},
    },
  },
});
