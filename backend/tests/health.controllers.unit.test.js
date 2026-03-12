/**
 * @jest-environment node
 */
import { describe, it, expect } from '@jest/globals';
import { getHealth, getDbHealth } from '../controllers/health.controllers.js';
import mongoose from 'mongoose';

const mkRes = () => {
  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

describe('health.controllers (unit)', () => {
  it('getHealth returns ok payload', () => {
    const res = mkRes();
    getHealth({}, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.env).toBe('test');
    expect(res.body.version).toBeDefined();
  });

  it('getDbHealth returns ok when readyState=1', () => {
    const original = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      get: () => 1,
      set: () => {},
    });
    const res = mkRes();
    getDbHealth({}, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    if (original) Object.defineProperty(mongoose.connection, 'readyState', original);
  });
});
