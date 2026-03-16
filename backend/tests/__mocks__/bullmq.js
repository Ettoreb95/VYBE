// Minimal BullMQ mock (ESM) to avoid Redis connections during tests
export class Queue {
  constructor(name, opts = {}) {
    this.name = name || 'mock-queue';
    this.opts = opts;
  }
  add(name, data, opts) {
    return Promise.resolve({ name, data, opts, id: 'mock-job-id' });
  }
  getJob(id) {
    return Promise.resolve(null);
  }
  close() {
    return Promise.resolve();
  }
}

export class QueueScheduler {
  constructor(name, opts = {}) {
    this.name = name || 'mock-scheduler';
    this.opts = opts;
  }
  close() {
    return Promise.resolve();
  }
}

export class Worker {
  constructor(name, processor, opts = {}) {
    this.name = name || 'mock-worker';
    this.processor = processor;
    this.opts = opts;
    this._handlers = {};
  }
  on(event, handler) {
    this._handlers[event] = handler;
  }
  emit(event, payload) {
    if (typeof this._handlers[event] === 'function') {
      this._handlers[event](payload);
    }
  }
  close() {
    return Promise.resolve();
  }
}
