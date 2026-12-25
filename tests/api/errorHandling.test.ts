import express, { type Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../../src/domain/errors/errors.js';
import { createErrorHandler } from '../../src/presentation/http/middleware/errorHandler.js';
import { RecordingLogger } from '../support/RecordingLogger.js';

describe('error handler', () => {
  let logger: RecordingLogger;

  beforeEach(() => {
    logger = new RecordingLogger();
  });

  function appThatThrows(error: unknown): Express {
    const app = express();
    app.get('/', () => {
      throw error;
    });
    app.use(createErrorHandler(logger));
    return app;
  }

  it.each([
    [new ValidationError('Name is required'), 400, 'validation'],
    [new UnauthorizedError('Please log in'), 401, 'unauthorized'],
    [new ForbiddenError('Owners only'), 403, 'forbidden'],
    [new NotFoundError('Room not found'), 404, 'not_found'],
    [new ConflictError('Username is taken'), 409, 'conflict'],
    [new RateLimitError('Slow down'), 429, 'rate_limited'],
  ])('answers %o with its own status', async (error, expectedStatus, expectedCode) => {
    const response = await request(appThatThrows(error)).get('/');

    expect(response.status).toBe(expectedStatus);
    expect(response.body).toEqual({ error: { code: expectedCode, message: error.message } });
    expect(logger.errors).toEqual([]);
  });

  it('hides the details of an unexpected error from the client, and logs them', async () => {
    const failure = new Error('connect failed: postgres://admin:secret@db');

    const response = await request(appThatThrows(failure)).get('/');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'internal', message: 'Something went wrong. Please try again later.' },
    });
    expect(response.text).not.toContain('secret');
    expect(logger.errors).toEqual([failure]);
  });

  it.each([['a string'], [{ status: 404 }]])(
    'treats a thrown value that is not an error as unexpected: %o',
    async (thrown) => {
      const response = await request(appThatThrows(thrown)).get('/');

      expect(response.status).toBe(500);
      expect(logger.errors).toEqual([thrown]);
    },
  );

  it('handles a rejected promise like a thrown error', async () => {
    const app = express();
    app.get('/', async () => {
      await Promise.resolve();
      throw new NotFoundError('Room not found');
    });
    app.use(createErrorHandler(logger));

    const response = await request(app).get('/');

    expect(response.status).toBe(404);
  });
});
