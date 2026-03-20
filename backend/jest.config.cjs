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
  runInBand: true,

  // Coverage
  collectCoverage: isCI && !isSprintMode,
  collectCoverageFrom: [
    'controllers/**/*.js',
    'services/**/*.js',
    'middlewares/**/*.js',
    'models/**/*.js',
    'repositories/**/*.js',
    '!**/*.test.js',
    '!**/tests/**',
    '!**/node_modules/**',
  ],
  coverageThreshold:
    isCI && !isSprintMode
      ? {
          global: {
            // Target V1.1: alzato il gate di coverage per aree critiche
            // statements/lines/functions: 85%, branches: 80%
            statements: 85,
            branches: 80,
            functions: 85,
            lines: 85,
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

  // Altre impostazioni esistenti utili al progetto
  clearMocks: true,
  resetMocks: false,
  injectGlobals: true,
  testRunner: 'jest-circus/runner',

  // Mappature dei moduli per i mock esistenti
  // NOTA: mongoose NON viene mappato globalmente per non interferire con
  // mongodb-memory-server in setup.js. Il mock mongoose.js in __mocks__
  // va usato solo nei test unitari tramite jest.mock('mongoose') esplicito.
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
    '^axios$': '<rootDir>/tests/__mocks__/axios.js',
    '^\.\.\/\.\.\/repositories\/user\.repository\.js$':
      '<rootDir>/repositories/user.repository.js',
  },
  roots: ['<rootDir>'],
  moduleDirectories: ['node_modules', '<rootDir>'],
  moduleFileExtensions: ['js', 'mjs'],

  // Output verboso
  verbose: false,
};
