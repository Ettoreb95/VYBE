const isSprintMode = process.env.SPRINT_MODE === 'true' || process.env.JEST_SPRINT === 'true';
const isCI = process.env.CI === 'true';
module.exports = {
  // Nessuna trasformazione — Node gestisce ESM nativo con --experimental-vm-modules
  transform: {},

  // Ambiente test
  testEnvironment: 'node',

  // Setup files
  setupFiles: ['<rootDir>/tests/jest.env.setup.cjs'],
  setupFilesAfterEnv: ['./tests/setup.js'],

  // Pattern
  testMatch: ['**/tests/**/*.test.js', '**/tests/**/*.spec.js', '**/__tests__/**/*.test.js'],

  // Ignora
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],

  // Timeout per mongodb-memory-server
  testTimeout: 30000,
  maxWorkers: 1,
  // runInBand rimosso dal config — va passato solo via CLI (già in npm test script)

  // Coverage
  collectCoverage: isCI && !isSprintMode,
  collectCoverageFrom: [
    'controllers/**/*.js',
    'services/**/*.js',
    'middlewares/**/*.js',
    'models/**/*.js',
    '!**/node_modules/**',
    '!**/__tests__/**',
    '!**/tests/**',
    '!**/node_modules/**',
  ],
  coverageThreshold:
    isCI && !isSprintMode
      ? {
          global: {
            statements: 10,
            branches: 5,
            functions: 10,
            lines: 10,
          },
        }
      : undefined,
  coverageReporters: ['text', 'lcov', 'html'],

  // Mostra test lenti
  slowTestThreshold: 5000,

  // Forza uscita dopo i test
  forceExit: true,

  // Rileva handle aperti
  detectOpenHandles: true,

  clearMocks: true,
  resetMocks: false,
  injectGlobals: true,
  testRunner: 'jest-circus/runner',

  moduleNameMapper: {
    '^bullmq$': '<rootDir>/tests/__mocks__/bullmq.js',
    '^bullmq/(.*)$': '<rootDir>/tests/__mocks__/bullmq.js',
    '^ioredis$': '<rootDir>/tests/__mocks__/ioredis.js',
    '^ioredis/(.*)$': '<rootDir>/tests/__mocks__/ioredis.js',
    '^web-push$': '<rootDir>/tests/__mocks__/web-push.js',
    '^sharp$': '<rootDir>/tests/__mocks__/sharp.js',
    '^meilisearch$': '<rootDir>/tests/__mocks__/meilisearch.js',
    '^bcrypt$': '<rootDir>/tests/__mocks__/bcrypt.js',
    '^nodemailer$': '<rootDir>/tests/__mocks__/nodemailer.js',
    '^otplib$': '<rootDir>/tests/__mocks__/otplib.js',
  },
};
