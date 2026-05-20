import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'libsodium-wrappers': 'libsodium-wrappers-sumo',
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
