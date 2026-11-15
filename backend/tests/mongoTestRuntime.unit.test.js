import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { jest } from '@jest/globals';
import {
  __getMongoTestRuntimeStateForTests,
  __resetMongoTestRuntimeForTests,
  acquireMongoTestDatabase,
  releaseMongoTestDatabase,
} from './mongoTestRuntime.js';

const execFileAsync = promisify(execFile);

describe('mongoTestRuntime', () => {
  const originalMongoUri = process.env.MONGO_URI;
  const originalForceRealMongo = process.env.FORCE_REAL_MONGO;

  afterEach(async () => {
    jest.restoreAllMocks();
    await __resetMongoTestRuntimeForTests();

    if (typeof originalMongoUri === 'undefined') {
      delete process.env.MONGO_URI;
    } else {
      process.env.MONGO_URI = originalMongoUri;
    }

    if (typeof originalForceRealMongo === 'undefined') {
      delete process.env.FORCE_REAL_MONGO;
    } else {
      process.env.FORCE_REAL_MONGO = originalForceRealMongo;
    }
  });

  it('acquires and releases an in-memory Mongo instance while restoring the previous env', async () => {
    process.env.MONGO_URI = 'mongodb://example.test:27017/external-before-tests';

    const uri = await acquireMongoTestDatabase();
    const stateAfterAcquire = __getMongoTestRuntimeStateForTests();

    expect(uri).toMatch(/^mongodb:\/\//);
    expect(uri).not.toBe('mongodb://example.test:27017/external-before-tests');
    expect(process.env.MONGO_URI).toBe(uri);
    expect(stateAfterAcquire.refs).toBe(1);
    expect(stateAfterAcquire.mode).toBe('memory');
    expect(stateAfterAcquire.memoryEnvApplied).toBe(true);
    expect(mongoose.connection.readyState).toBe(1);

    await releaseMongoTestDatabase();

    const stateAfterRelease = __getMongoTestRuntimeStateForTests();
    expect(stateAfterRelease.refs).toBe(0);
    expect(stateAfterRelease.server).toBeNull();
    expect(stateAfterRelease.mode).toBeNull();
    expect(stateAfterRelease.memoryEnvApplied).toBe(false);
    expect(process.env.MONGO_URI).toBe('mongodb://example.test:27017/external-before-tests');
    expect(mongoose.connection.readyState).toBe(0);
  });

  it('rolls back the refcount when startup fails', async () => {
    const createSpy = jest
      .spyOn(MongoMemoryServer, 'create')
      .mockRejectedValueOnce(new Error('synthetic startup failure'));

    await expect(acquireMongoTestDatabase()).rejects.toThrow('synthetic startup failure');

    const state = __getMongoTestRuntimeStateForTests();
    expect(createSpy).toHaveBeenCalled();
    expect(state.refs).toBe(0);
    expect(state.server).toBeNull();
    expect(state.uri).toBeNull();
    expect(state.stopPromise).toBeNull();
    expect(mongoose.connection.readyState).toBe(0);
  });

  it('uses an external Mongo URI without overwriting the env and disconnects only the owned connection on release', async () => {
    const externalServer = await MongoMemoryServer.create({
      instance: { port: 0, launchTimeout: 120000 },
    });

    try {
      process.env.FORCE_REAL_MONGO = 'true';
      process.env.MONGO_URI = externalServer.getUri();

      const uri = await acquireMongoTestDatabase();
      const stateAfterAcquire = __getMongoTestRuntimeStateForTests();

      expect(uri).toBe(externalServer.getUri());
      expect(process.env.MONGO_URI).toBe(externalServer.getUri());
      expect(stateAfterAcquire.refs).toBe(1);
      expect(stateAfterAcquire.mode).toBe('external');
      expect(stateAfterAcquire.externalConnectionOwned).toBe(true);
      expect(stateAfterAcquire.memoryEnvApplied).toBe(false);
      expect(mongoose.connection.readyState).toBe(1);

      await releaseMongoTestDatabase();

      const stateAfterRelease = __getMongoTestRuntimeStateForTests();
      expect(stateAfterRelease.refs).toBe(0);
      expect(stateAfterRelease.mode).toBeNull();
      expect(stateAfterRelease.externalConnectionOwned).toBe(false);
      expect(process.env.MONGO_URI).toBe(externalServer.getUri());
      expect(mongoose.connection.readyState).toBe(0);
    } finally {
      await externalServer.stop({ doCleanup: true, force: true });
    }
  });

  it('fails loudly on an unbalanced release instead of silently clamping the refcount', async () => {
    await expect(releaseMongoTestDatabase()).rejects.toThrow(
      'releaseMongoTestDatabase called without matching acquire',
    );

    const state = __getMongoTestRuntimeStateForTests();
    expect(state.refs).toBe(0);
    expect(state.diagnostics).toEqual([
      expect.objectContaining({
        type: 'unbalanced-release',
      }),
    ]);
  });

  it('shares runtime state across imports in the same process but not across processes', async () => {
    await acquireMongoTestDatabase();

    const moduleUrl = new URL('./mongoTestRuntime.js', import.meta.url).href;
    const sameProcessModule = await import(`${moduleUrl}?same-process-check=1`);

    expect(sameProcessModule.__getMongoTestRuntimeStateForTests().refs).toBe(1);

    const childScript = `import { __getMongoTestRuntimeStateForTests } from ${JSON.stringify(moduleUrl)}; console.log(JSON.stringify(__getMongoTestRuntimeStateForTests()));`;
    const { stdout } = await execFileAsync(
      process.execPath,
      ['--input-type=module', '-e', childScript],
      {
        cwd: path.resolve(process.cwd(), 'backend'),
      },
    );
    const childState = JSON.parse(stdout.trim());

    expect(childState.refs).toBe(0);
    expect(childState.mode).toBeNull();
  });
});
