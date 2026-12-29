import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestApp } from '../support/createTestApp.js';

describe('web pages', () => {
  let app: Express;

  beforeEach(async () => {
    ({ app } = await createTestApp());
  });

  it('serves the page at the root address', async () => {
    const response = await request(app).get('/').expect(200);

    expect(response.type).toBe('text/html');
    expect(response.text).toContain('<title>Room Notes</title>');
  });

  it.each([
    ['/js/main.js', 'text/javascript'],
    ['/styles.css', 'text/css'],
  ])('serves %s as %s', async (path, type) => {
    expect((await request(app).get(path).expect(200)).type).toBe(type);
  });

  it.each(['/', '/api/health'])('lets %s load nothing from other sites', async (path) => {
    const response = await request(app).get(path);

    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('answers an unknown page with the usual not-found error', async () => {
    const response = await request(app).get('/nothing.html').expect(404);

    expect(response.body).toEqual({
      error: { code: 'not_found', message: 'Cannot find GET /nothing.html' },
    });
  });
});
