import type { Express } from 'express';
import request from 'supertest';

export const PASSWORD = 'secret-password';

/** A client that keeps its cookies between requests, like a browser. */
export type Browser = ReturnType<typeof request.agent>;

export async function register(app: Express, username: string): Promise<void> {
  await request(app).post('/api/auth/register').send({ username, password: PASSWORD }).expect(201);
}

/** Returns a browser that is logged in as this registered user. */
export async function logIn(app: Express, username: string): Promise<Browser> {
  const browser = request.agent(app);
  await browser.post('/api/auth/login').send({ username, password: PASSWORD }).expect(200);
  return browser;
}

/** Registers the user and returns a browser that is logged in as them. */
export async function logInAs(app: Express, username: string): Promise<Browser> {
  await register(app, username);
  return logIn(app, username);
}
