import { describe, it, expect, beforeAll } from '@jest/globals';

let enqueuePythonJob;
let PYTHON_JOB_TYPES;

describe('pythonQueue', () => {
  beforeAll(async () => {
    const mod = await import('../../queues/pythonQueue.js');
    enqueuePythonJob = mod.enqueuePythonJob;
    PYTHON_JOB_TYPES = mod.PYTHON_JOB_TYPES;
  });

  it('enqueuePythonJob chiama Queue.add con jobType e payload', async () => {
    const jobType = Object.values(PYTHON_JOB_TYPES)[0] || 'test_job';
    const payload = { userId: '123', data: 'test' };
    const result = await enqueuePythonJob(jobType, payload);
    expect(result).toBeTruthy();
    expect(typeof result.id).toBe('string');
  });

  it('enqueuePythonJob usa jobId custom se fornito', async () => {
    const jobType = Object.values(PYTHON_JOB_TYPES)[0] || 'test_job';
    const customId = 'custom-id';
    const result = await enqueuePythonJob(jobType, {}, { jobId: customId });
    expect(result).toBeTruthy();
    expect(result.opts).toBeDefined();
    expect(result.opts.jobId).toBe(customId);
  });

  it('PYTHON_JOB_TYPES è definito e non vuoto', () => {
    expect(typeof PYTHON_JOB_TYPES).toBe('object');
    expect(Object.keys(PYTHON_JOB_TYPES).length).toBeGreaterThan(0);
  });
});

