/** 
  * Test rate limiting ISOLATO: zero DB, zero BullMQ, zero Socket. 
  * Usa un'app Express minimale con endpoint dummy. 
  */ 
import express from 'express'; 
import request from 'supertest'; 
import { rateLimit } from 'express-rate-limit'; 

const buildApp = (max, windowMs = 60_000) => { 
  const app = express(); 
  const limiter = rateLimit({ 
    windowMs, 
    max, 
    standardHeaders: true, 
    legacyHeaders: false, 
    // MemoryStore isolata per ogni istanza → no stato condiviso 
    skip: () => false, 
  }); 
  app.get('/ping', limiter, (req, res) => res.json({ pong: true })); 
  return app; 
}; 

describe('Rate Limiter - non-blocking', () => { 
  it('risponde 200 sotto la soglia', async () => { 
    const app = buildApp(10); 
    for (let i = 0; i < 9; i++) { 
      const res = await request(app).get('/ping'); 
      expect(res.status).toBe(200); 
    } 
  }); 
}); 

describe('Rate Limiter - blocking', () => { 
  it('restituisce 429 al superamento soglia', async () => { 
    const app = buildApp(3); 
    for (let i = 0; i < 3; i++) await request(app).get('/ping'); 
    const res = await request(app).get('/ping'); 
    expect(res.status).toBe(429); 
  }); 

  it('header RateLimit-Remaining presente', async () => { 
    const app = buildApp(5); 
    const res = await request(app).get('/ping'); 
    expect(res.headers['ratelimit-remaining']).toBeDefined(); 
  }); 
});
