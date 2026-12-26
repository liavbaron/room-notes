import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/presentation/http/createApp.js';
import { RecordingLogger } from '../support/RecordingLogger.js';

describe('application', () => {
  let app: Express;
  let logger: RecordingLogger;

  beforeEach(() => {
    logger = new RecordingLogger();
    app = createApp({ logger });
  });

  it('reports that it is healthy', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('answers an unknown address with a not found error', async () => {
    const response = await request(app).get('/api/nothing-here');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'not_found', message: 'Cannot find GET /api/nothing-here' },
    });
  });

  it('answers malformed JSON with a client error, not a server error', async () => {
    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: 'bad_request', message: 'The request could not be read.' },
    });
    expect(logger.errors).toEqual([]);
  });

  it('refuses a body that is too large', async () => {
    const response = await request(app)
      .post('/api/health')
      .send({ text: 'a'.repeat(200_000) });

    expect(response.status).toBe(413);
  });

  it('does not reveal which framework it runs on', async () => {
    const response = await request(app).get('/api/health');

    expect(response.headers).not.toHaveProperty('x-powered-by');
  });
});
