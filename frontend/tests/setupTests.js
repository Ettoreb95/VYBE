import '@testing-library/jest-dom';

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
    constructor(callback) {
        this.callback = callback;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
};

// Vitest compatibility for existing Jest-style tests
// Map global jest API to Vitest's vi implementation
try {
  // eslint-disable-next-line import/no-unresolved
  const { vi } = await import('vitest');
  // Provide basic jest alias for mock, fn, spyOn, useFakeTimers, etc.
  // This keeps legacy tests that call jest.* working under Vitest.
  // If running under Jest, this is a no-op.
  // eslint-disable-next-line no-undef
  global.jest = vi;
} catch (_) {
  // Running under Jest or another runner; ignore
}

// MSW: set up request interception for axios/fetch used in tests
try {
  const { server } = await import('./msw/server.js');
  // Establish API mocking before all tests.
  beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
  // Reset any request handlers that are declared as a part of our tests
  // (i.e. for testing one-time error scenarios)
  afterEach(() => server.resetHandlers());
  // Clean up once the tests are done.
  afterAll(() => server.close());
} catch (e) {
  // If MSW is not installed yet, tests that don't rely on it will still run.
}

// Provide a safe default for navigator.clipboard in JSDOM
if (!global.navigator.clipboard) {
  global.navigator.clipboard = {
    writeText: async () => {},
    readText: async () => '',
  };
}

// Mock socket hook globally to avoid real-time side effects in component tests
try {
  const { vi } = await import('vitest');
  vi.mock('@/hooks/useSocket', () => ({
    useSocket: () => ({ socket: null, onlineUsers: [] }),
  }));
} catch (_) {
  // Ignore if not under Vitest
}
