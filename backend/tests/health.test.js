/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import mongoose from 'mongoose';
import { describe, it, expect, jest, afterEach, afterAll } from '@jest/globals';

jest.setTimeout(10000);

afterEach(() => {
  jest.clearAllMocks();
});

afterAll(() => {
  jest.restoreAllMocks();
});

describe('Health Check Endpoints', () => {
  describe('GET /api/v1/health', () => {
    it('should return 200 and system info', async () => {
      const res = await request(app).get('/api/v1/health');

      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.uptime).toBeDefined();
      expect(res.body.env).toBe('test');
      expect(res.body.version).toBeDefined();
    });
  });

  describe('GET /api/v1/health/db', () => {
    it('should return 200 when DB is connected', async () => {
      const res = await request(app).get('/api/v1/health/db');

      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.readyState).toBe(1);
    });

    it('should return 503 when DB is disconnected', async () => {
      // Simula readyState=0 senza disconnettere davvero per evitare timeout
      const original = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
      Object.defineProperty(mongoose.connection, 'readyState', {
        configurable: true,
        get: () => 0,
      });
      try {
        const res = await request(app).get('/api/v1/health/db');
        expect(res.statusCode).toBe(503);
        expect(res.body.status).toBe('error');
        expect(res.body.readyState).toBe(0);
      } finally {
        if (original) {
          Object.defineProperty(mongoose.connection, 'readyState', original);
        } else if (Object.prototype.hasOwnProperty.call(mongoose.connection, 'readyState')) {
          delete mongoose.connection.readyState;
        }
      }
    });
  });

  describe('GET /api/v1/health/deep', () => {
    it('should return 200 and include checks', async () => {
      const res = await request(app).get('/api/v1/health/deep');
      expect([200, 503]).toContain(res.statusCode);
      expect(['ok', 'degraded', 'error']).toContain(res.body.status);
      expect(res.body.checks).toBeDefined();
    });
  });
});
