import { describe, it, expect, jest, beforeAll } from '@jest/globals';
global.fetch = jest.fn();
jest.unstable_mockModule('bullmq', () => ({
  Worker: jest.fn().mockImplementation((queue, handler) => ({
    on: jest.fn(),
    handler,
    queue,
  })),
  Queue: jest.fn().mockImplementation(() => ({
    add: jest.fn(),
  })),
}));

describe('pythonWorker', () => {
  let startPythonWorker;

  beforeAll(async () => {
    const mod = await import('../../workers/pythonWorker.js');
    startPythonWorker = mod.startPythonWorker;
  });

  it('startPythonWorker ritorna un worker', () => {
    const worker = startPythonWorker();
    expect(worker).toBeDefined();
    expect(worker.on).toBeDefined();
  });

  it('handler chiama callPythonSidecar per TRANSLATE_THREAD', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ translated: 'ciao' }),
    });

    const worker = startPythonWorker();
    const result = await worker.handler({
      id: 'test-1',
      name: 'translate_thread',
      data: { threadId: '123', content: 'hello', targetLanguage: 'it' },
    });

    expect(global.fetch).toHaveBeenCalled();
    expect(result.translated).toBe('ciao');
  });

  it('handler gestisce job type sconosciuto senza crash', async () => {
    const worker = startPythonWorker();
    const result = await worker.handler({
      id: 'test-2',
      name: 'unknown_job',
      data: {},
    });
    expect(result).toBeNull();
  });

  it('handler lancia errore se sidecar risponde non-ok', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => 'Internal Server Error',
    });

    const worker = startPythonWorker();
    await expect(
      worker.handler({
        id: 'test-3',
        name: 'translate_thread',
        data: { threadId: '456', content: 'test', targetLanguage: 'en' },
      }),
    ).rejects.toThrow('Sidecar error 500');
  });
});
