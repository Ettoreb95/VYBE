/**
 * @jest-environment node
 */
import request from 'supertest';
import { app } from '../socket.js';
import mongoose from 'mongoose';
import { describe, it, expect } from '@jest/globals';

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
            // Ensure DB is connected (setup.js does this)
            const res = await request(app).get('/api/v1/health/db');
            
            expect(res.statusCode).toBe(200);
            expect(res.body.status).toBe('ok');
            expect(res.body.readyState).toBe(1);
        });

        it('should return 503 when DB is disconnected', async () => {
            // Disconnect
            await mongoose.disconnect();
            
            try {
                const res = await request(app).get('/api/v1/health/db');
                
                expect(res.statusCode).toBe(503);
                expect(res.body.status).toBe('error');
                // readyState is 0 (disconnected)
                expect(res.body.readyState).toBe(0);
            } finally {
                // Reconnect using the exposed URI from setup.js
                if (process.env.MONGO_URI) {
                    await mongoose.connect(process.env.MONGO_URI);
                }
            }
        });
    });

    describe('GET /api/v1/health/deep', () => {
        it('should return 200 and include checks', async () => {
            const res = await request(app).get('/api/v1/health/deep');
            expect(res.statusCode).toBe(200);
            expect(['ok','degraded']).toContain(res.body.status);
            expect(res.body.checks).toBeDefined();
        });
    });
});
