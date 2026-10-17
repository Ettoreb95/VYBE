import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import mongoose from 'mongoose';
import { app, globalErrorHandler } from '../app.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';

// Costruisce una mini app che delega l'errore direttamente all'error handler reale
const appThrowing = (err) => {
  const testApp = express();
  testApp.get('/__boom', (_req, _res, next) => next(err));
  testApp.use(globalErrorHandler);
  return testApp;
};

describe('globalErrorHandler - errori Mongoose', () => {
  it('mappa CastError in HTTP 400 con codice VALIDATION_ERROR', async () => {
    const castError = new mongoose.Error.CastError('ObjectId', 'me', 'post');

    const res = await request(appThrowing(castError)).get('/__boom');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe(ErrorCodes.VALIDATION_ERROR);
    expect(res.body.message).toBe('Identificativo non valido');
  });

  it('mappa ValidationError in HTTP 400 con codice VALIDATION_ERROR', async () => {
    const validationError = new mongoose.Error.ValidationError();
    validationError.addError(
      'content',
      new mongoose.Error.ValidatorError({
        path: 'content',
        message: 'Path `content` is required.',
      }),
    );

    const res = await request(appThrowing(validationError)).get('/__boom');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe(ErrorCodes.VALIDATION_ERROR);
    expect(res.body.message).toContain('required');
  });

  it('non altera gli errori operazionali (AppError 404)', async () => {
    const notFound = new AppError('Comment not found', 404, ErrorCodes.NOT_FOUND);

    const res = await request(appThrowing(notFound)).get('/__boom');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe(ErrorCodes.NOT_FOUND);
    expect(res.body.message).toBe('Comment not found');
  });

  it('non altera gli errori generici (500 INTERNAL_ERROR)', async () => {
    const res = await request(appThrowing(new Error('boom'))).get('/__boom');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe(ErrorCodes.INTERNAL_ERROR);
  });
});

describe('GET /api/v1/comments/me (ObjectId non valido)', () => {
  it('risponde 400 invece di 500', async () => {
    const res = await request(app).get('/api/v1/comments/me');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe(ErrorCodes.VALIDATION_ERROR);
  });
});
