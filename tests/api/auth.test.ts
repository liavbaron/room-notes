import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { SESSION_LIFETIME_MS } from '../../src/application/services/AuthService.js';
import { logInAs, PASSWORD } from '../support/accounts.js';
import { createTestApp, type TestApp } from '../support/createTestApp.js';
import { anyId } from '../support/matchers.js';

describe('accounts and login', () => {
  const credentials = { username: 'liav', password: PASSWORD };
  let testApp: TestApp;
  let app: Express;

  beforeEach(async () => {
    testApp = await createTestApp();
    app = testApp.app;
  });

  function sendRegistration(body: object = credentials) {
    return request(app).post('/api/auth/register').send(body);
  }

  function sessionCookie(response: request.Response): string {
    const cookies = ([] as string[]).concat(response.headers['set-cookie'] ?? []);
    const cookie = cookies.find((value) => value.startsWith('session='));
    if (!cookie) {
      throw new Error('The response set no session cookie');
    }
    return cookie;
  }

  describe('registering', () => {
    it('creates an account and returns it without the password', async () => {
      const response = await sendRegistration();

      expect(response.status).toBe(201);
      expect(response.body).toEqual({ user: { id: anyId, username: 'liav' } });
      expect(response.text).not.toContain(PASSWORD);
      expect(response.text).not.toContain('scrypt');
    });

    it('refuses a username that is already taken, in any letter case', async () => {
      await sendRegistration();

      const response = await sendRegistration({ username: 'LIAV', password: 'another-password' });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        error: { code: 'conflict', message: 'This username is already taken.' },
      });
    });

    it.each(['ab', 'liav bar', 'ליאב', 'liav!', 'a'.repeat(31)])(
      'refuses the username "%s"',
      async (username) => {
        const response = await sendRegistration({ username, password: PASSWORD });

        expect(response.status).toBe(400);
        expect(response.body).toMatchObject({ error: { code: 'validation' } });
      },
    );

    it('refuses a password that is too short', async () => {
      const response = await sendRegistration({ username: 'liav', password: 'short' });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        error: { message: 'A password must be 8 to 128 characters long.' },
      });
    });

    it.each([
      ['no body', undefined],
      ['no username', { password: PASSWORD }],
      ['no password', { username: 'liav' }],
      ['a username that is not text', { username: 42, password: PASSWORD }],
      ['a password that is not text', { username: 'liav', password: [PASSWORD] }],
    ])('refuses a request with %s', async (_reason, body) => {
      const response = await request(app).post('/api/auth/register').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code: 'validation' } });
    });

    it('does not log the user in', async () => {
      const response = await sendRegistration();

      expect(response.headers['set-cookie']).toBeUndefined();
    });
  });

  describe('logging in', () => {
    beforeEach(async () => {
      await sendRegistration();
    });

    it('returns the user and sets a session cookie that scripts cannot read', async () => {
      const response = await request(app).post('/api/auth/login').send(credentials);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ user: { id: anyId, username: 'liav' } });
      const cookie = sessionCookie(response);
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Lax/);
      expect(cookie).toMatch(/Path=\//);
      expect(cookie).toMatch(/Expires=/);
    });

    it('accepts the username in any letter case', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ username: 'Liav', password: PASSWORD });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ user: { username: 'liav' } });
    });

    it.each([
      ['a wrong password', { username: 'liav', password: 'wrong-password' }],
      ['an unknown username', { username: 'dana', password: PASSWORD }],
      ['an invalid username', { username: 'not valid!', password: PASSWORD }],
    ])('refuses %s with the same answer, and sets no cookie', async (_reason, body) => {
      const response = await request(app).post('/api/auth/login').send(body);

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: { code: 'unauthorized', message: 'Wrong username or password.' },
      });
      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('refuses a request without a password', async () => {
      const response = await request(app).post('/api/auth/login').send({ username: 'liav' });

      expect(response.status).toBe(400);
    });
  });

  describe('the current user', () => {
    it('is known after logging in', async () => {
      const agent = await logInAs(app, 'liav');

      const response = await agent.get('/api/auth/me');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ user: { id: anyId, username: 'liav' } });
    });

    it('is unknown without a session cookie', async () => {
      const response = await request(app).get('/api/auth/me');

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: { code: 'unauthorized', message: 'Please log in.' } });
    });

    it('is unknown with a made-up session cookie', async () => {
      const response = await request(app).get('/api/auth/me').set('Cookie', 'session=made-up');

      expect(response.status).toBe(401);
    });

    it('is unknown once the session expires', async () => {
      const agent = await logInAs(app, 'liav');

      testApp.clock.advance(SESSION_LIFETIME_MS);

      expect((await agent.get('/api/auth/me')).status).toBe(401);
    });

    it('is found among other cookies', async () => {
      await sendRegistration();
      const login = await request(app).post('/api/auth/login').send(credentials);
      const token = sessionCookie(login).split(';')[0];

      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `theme=dark; ${token}; lang=he`);

      expect(response.status).toBe(200);
    });
  });

  describe('logging out', () => {
    it('ends the session and clears the cookie', async () => {
      const agent = await logInAs(app, 'liav');

      const response = await agent.post('/api/auth/logout');

      expect(response.status).toBe(204);
      expect(sessionCookie(response)).toMatch(/Expires=Thu, 01 Jan 1970/);
      expect((await agent.get('/api/auth/me')).status).toBe(401);
    });

    it('ends the session on the server, so a copied cookie stops working', async () => {
      await sendRegistration();
      const login = await request(app).post('/api/auth/login').send(credentials);
      const copiedCookie = sessionCookie(login).split(';')[0] ?? '';

      await request(app).post('/api/auth/logout').set('Cookie', copiedCookie).expect(204);

      const response = await request(app).get('/api/auth/me').set('Cookie', copiedCookie);
      expect(response.status).toBe(401);
    });

    it('succeeds even when nobody is logged in', async () => {
      const response = await request(app).post('/api/auth/logout');

      expect(response.status).toBe(204);
    });
  });
});
