export default {
  testEnvironment: 'node',
  verbose: true,
  transform: {},
  setupFilesAfterEnv: ['./tests/setup.js'],
  testTimeout: 30000,
  globalSetup: './tests/sprintSetup.js',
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
      statements: 45,
      branches: 35,
      functions: 45,
      lines: 45,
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
  },
};
