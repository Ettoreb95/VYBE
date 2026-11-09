import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

const STATE_KEY = '__vybeMongoMemoryRuntime';
const MONGO_LAUNCH_TIMEOUT_MS = 120000;

function createState() {
  return {
    server: null,
    uri: null,
    refs: 0,
    creating: null,
    stopPromise: null,
    mode: null,
    externalConnectionOwned: false,
    memoryEnvApplied: false,
    previousMongoUri: {
      hadOwnProperty: false,
      value: undefined,
    },
    diagnostics: [],
  };
}

function getState() {
  if (!process[STATE_KEY]) {
    // Shared only within the current Node.js process.
    process[STATE_KEY] = createState();
  }

  return process[STATE_KEY];
}

function rememberMongoUriEnv(state) {
  if (state.memoryEnvApplied) {
    return;
  }

  state.previousMongoUri = {
    hadOwnProperty: Object.prototype.hasOwnProperty.call(process.env, 'MONGO_URI'),
    value: process.env.MONGO_URI,
  };
}

function applyMemoryMongoUri(state, uri) {
  rememberMongoUriEnv(state);
  process.env.MONGO_URI = uri;
  state.memoryEnvApplied = true;
}

function restoreMongoUriEnv(state) {
  if (!state.memoryEnvApplied) {
    return;
  }

  if (state.previousMongoUri.hadOwnProperty) {
    process.env.MONGO_URI = state.previousMongoUri.value;
  } else {
    delete process.env.MONGO_URI;
  }

  state.memoryEnvApplied = false;
  state.previousMongoUri = {
    hadOwnProperty: false,
    value: undefined,
  };
}

async function ensureDisconnected() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

async function connectMongoose(uri) {
  if (mongoose.connection.readyState === 1) {
    return { owned: false };
  }

  if (mongoose.connection.readyState !== 0) {
    await ensureDisconnected();
  }

  await mongoose.connect(uri);
  return { owned: true };
}

async function startMemoryServer(state) {
  if (state.stopPromise) {
    await state.stopPromise;
  }

  if (state.server) {
    state.mode = 'memory';
    applyMemoryMongoUri(state, state.uri);
    return state.uri;
  }

  if (!state.creating) {
    state.creating = (async () => {
      const server = await MongoMemoryServer.create({
        instance: { port: 0, launchTimeout: MONGO_LAUNCH_TIMEOUT_MS },
      });

      state.server = server;
      state.uri = server.getUri();
      state.mode = 'memory';
      applyMemoryMongoUri(state, state.uri);
      return state.uri;
    })()
      .catch((error) => {
        state.server = null;
        state.uri = null;
        state.mode = null;
        restoreMongoUriEnv(state);
        throw error;
      })
      .finally(() => {
        state.creating = null;
      });
  }

  return state.creating;
}

async function shutdownRuntime(state) {
  if (state.creating) {
    await state.creating.catch(() => {});
  }

  if (state.externalConnectionOwned) {
    await ensureDisconnected();
    state.externalConnectionOwned = false;
    state.mode = null;
    restoreMongoUriEnv(state);
    return;
  }

  if (!state.server) {
    restoreMongoUriEnv(state);
    state.uri = null;
    state.mode = null;
    return;
  }

  const server = state.server;
  state.server = null;
  state.uri = null;
  state.mode = null;
  restoreMongoUriEnv(state);

  await ensureDisconnected();
  await server.stop({ doCleanup: true, force: true });
}

export async function ensureMongoTestConnection() {
  const state = getState();
  const useRealMongo = process.env.FORCE_REAL_MONGO === 'true';

  if (state.stopPromise) {
    await state.stopPromise;
  }

  if (useRealMongo && process.env.MONGO_URI) {
    const result = await connectMongoose(process.env.MONGO_URI);
    state.mode = 'external';
    state.externalConnectionOwned = state.externalConnectionOwned || result.owned;
    return process.env.MONGO_URI;
  }

  const uri = await startMemoryServer(state);
  await connectMongoose(uri);
  return uri;
}

export async function acquireMongoTestDatabase() {
  const state = getState();
  state.refs += 1;

  try {
    return await ensureMongoTestConnection();
  } catch (error) {
    state.refs -= 1;

    if (state.refs < 0) {
      state.refs = 0;
    }

    if (state.refs === 0) {
      await shutdownRuntime(state).catch(() => {});
    }

    throw error;
  }
}

export async function releaseMongoTestDatabase() {
  const state = getState();

  if (state.stopPromise) {
    await state.stopPromise;
    return;
  }

  if (state.refs === 0) {
    const error = new Error('releaseMongoTestDatabase called without matching acquire');
    state.diagnostics.push({
      type: 'unbalanced-release',
      message: error.message,
    });
    throw error;
  }

  state.refs -= 1;

  if (state.refs > 0) {
    return;
  }

  state.stopPromise = shutdownRuntime(state).finally(() => {
    state.stopPromise = null;
  });
  await state.stopPromise;
}

export function __getMongoTestRuntimeStateForTests() {
  const state = getState();
  return {
    server: state.server,
    uri: state.uri,
    refs: state.refs,
    creating: state.creating,
    stopPromise: state.stopPromise,
    mode: state.mode,
    externalConnectionOwned: state.externalConnectionOwned,
    memoryEnvApplied: state.memoryEnvApplied,
    previousMongoUri: { ...state.previousMongoUri },
    diagnostics: [...state.diagnostics],
  };
}

export async function __resetMongoTestRuntimeForTests() {
  const state = getState();
  state.refs = 0;

  if (state.stopPromise) {
    await state.stopPromise.catch(() => {});
  }

  await shutdownRuntime(state).catch(() => {});
  process[STATE_KEY] = createState();
}
