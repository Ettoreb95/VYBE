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
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setupTests.js'],
    css: false,
    coverage: {
      reporter: ['text', 'lcov', 'html'],
      // Target V1.1: alzato il gate di coverage per aree critiche
      thresholds:
        process.env.CI === 'true'
          ? {
              lines: 85,
              functions: 85,
              branches: 80,
              statements: 85,
            }
          : undefined,
    },
  },
});
