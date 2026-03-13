export default {
  testEnvironment: 'node',
  verbose: true,
  transform: {},
  setupFilesAfterEnv: ['./tests/setup.js'],
  // Timeout generoso per suite di integrazione
  testTimeout: 60000,
  // Esegui ogni suite con parallelismo limitato
  maxWorkers: 2,
  // Sequencer custom per isolare le suite pesanti
  testSequencer: './tests/jestSequencer.cjs',
  // Setup/teardown globali
  globalSetup: './tests/globalSetup.js',
  globalTeardown: './tests/globalTeardown.js',
  testMatch: ['**/?(*.)+(spec|test).[jt]s?(x)'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  collectCoverage: true,
  collectCoverageFrom: [
    'controllers/**/*.js',
    'models/**/*.js',
    'middlewares/**/*.js',
    'utils/**/*.js',
  ],
  coverageReporters: ['text', 'lcov', 'json-summary'],
  coverageThreshold: {
    global: {
      statements: 10,
      branches: 3,
      functions: 7,
      lines: 10,
    },
    './utils/urlMetadata.js': {
      statements: 0,
      branches: 0,
      functions: 0,
      lines: 0,
    },
    './utils/monitoring.js': {
      statements: 0,
      branches: 0,
      functions: 0,
      lines: 0,
    },
  },
  moduleNameMapper: {
    '^bullmq$': '<rootDir>/__mocks__/bullmq.js',
    '^.*/config/redis\\.js$': '<rootDir>/config/__mocks__/redis.js',
    '^web-push$': '<rootDir>/__mocks__/web-push.js',
    '^socket\\.io$': '<rootDir>/__mocks__/socket.io.js',
    '^@socket\\.io/redis-adapter$': '<rootDir>/__mocks__/@socket.io/redis-adapter.js',
    '^cloudinary$': '<rootDir>/__mocks__/cloudinary.js',
    '^cloudinary/v2$': '<rootDir>/__mocks__/cloudinary.js',
    '^multer$': '<rootDir>/__mocks__/multer.js',
  },
};
