import '@testing-library/jest-dom';
import { vi } from 'vitest';

{
  const w = global.window || globalThis;
  if (!w.requestAnimationFrame) {
    w.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  }
  if (!w.cancelAnimationFrame) {
    w.cancelAnimationFrame = (id) => clearTimeout(id);
  }
  if (!w.matchMedia) {
    w.matchMedia = (query) => ({
      matches: false,
      media: String(query || ''),
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    });
  }
  if (!global.requestAnimationFrame) global.requestAnimationFrame = w.requestAnimationFrame;
  if (!global.cancelAnimationFrame) global.cancelAnimationFrame = w.cancelAnimationFrame;
}

vi.mock('@/hooks/useSocket', () => ({
  SocketProvider: ({ children }) => children,
  useSocket: () => ({ socket: null, onlineUsers: [] }),
  default: () => ({ socket: null, onlineUsers: [] }),
}));

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
    constructor(callback) {
        this.callback = callback;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
};

global.jest = vi;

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
} catch (_) {
  // If MSW is not installed yet, tests that don't rely on it will still run.
}

// Provide a safe default for navigator.clipboard in JSDOM
if (!global.navigator.clipboard) {
  global.navigator.clipboard = {
    writeText: async () => {},
    readText: async () => '',
  };
}

const getValue = (obj, key) => {
  if (!obj || !key) return undefined;
  return key.split('.').reduce((acc, part) => {
    if (acc && typeof acc === 'object' && Object.prototype.hasOwnProperty.call(acc, part)) {
      return acc[part];
    }
    return undefined;
  }, obj);
};

const interpolate = (str, vars) => {
  if (typeof str !== 'string') return str;
  if (!vars) return str;
  return str.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (_, k) => {
    const v = vars[k];
    return v === undefined || v === null ? '' : String(v);
  });
};

const resolveKeyVariant = (key, vars, data) => {
  if (!vars) return key;

  if (typeof vars.count === 'number') {
    const count = vars.count;
    const zeroKey = `${key}.zero`;
    const oneKey = `${key}.one`;
    const otherKey = `${key}.other`;

    if (count === 0 && getValue(data, zeroKey) !== undefined) return zeroKey;
    if (count === 1 && getValue(data, oneKey) !== undefined) return oneKey;
    if (getValue(data, otherKey) !== undefined) return otherKey;
  }

  if (vars.gender) {
    const genderKey = `${key}.${vars.gender}`;
    if (getValue(data, genderKey) !== undefined) return genderKey;
  }

  return key;
};

const translate = (resources, language, fallbackLanguage) => (key, vars) => {
  const primary = resources?.[language] || {};
  const fallback = resources?.[fallbackLanguage] || {};

  const primaryVariantKey = resolveKeyVariant(key, vars, primary);
  const fallbackVariantKey = resolveKeyVariant(key, vars, fallback);

  const primaryValue = getValue(primary, primaryVariantKey);
  if (primaryValue !== undefined) {
    if (typeof primaryValue === 'object') return key;
    return interpolate(primaryValue, vars);
  }

  const fallbackValue = getValue(fallback, fallbackVariantKey);
  if (fallbackValue !== undefined) {
    if (typeof fallbackValue === 'object') return key;
    return interpolate(fallbackValue, vars);
  }

  return key;
};

const { default: it } = await import('../src/locales/it.json');
const { default: en } = await import('../src/locales/en.json');

globalThis.__VYBE_TEST_I18N__ = {
  language: 'it',
  fallbackLanguage: 'en',
  resources: {
    it,
    en,
  },
  t: translate({ it, en }, 'it', 'en'),
};
