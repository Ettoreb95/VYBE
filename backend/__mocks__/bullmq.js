import { jest } from '@jest/globals';

export class Queue {
  constructor(name, opts) {
    this.name = name;
    this.opts = opts;
  }
  add = jest.fn();
  process = jest.fn();
  on = jest.fn();
  close = jest.fn().mockResolvedValue();
}

export class Worker {
  constructor(name, processor, opts) {
    this.name = name;
    this.processor = processor;
    this.opts = opts;
  }
  on = jest.fn();
  close = jest.fn().mockResolvedValue();
  run = jest.fn().mockResolvedValue();
}
