import type { CookieOptions, Request, Response } from 'express';
import type { Session } from '../../domain/sessions/Session.js';

const COOKIE_NAME = 'session';

/**
 * HttpOnly keeps the token away from scripts on the page. SameSite=Lax stops other
 * sites from sending it along with their requests. Secure is added whenever the
 * request arrived over HTTPS.
 */
function cookieOptions(request: Request): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure: request.secure, path: '/' };
}

export function readSessionToken(request: Request): string | undefined {
  for (const pair of (request.headers.cookie ?? '').split(';')) {
    const [name, value] = pair.trim().split('=');
    if (name === COOKIE_NAME && value) {
      return value;
    }
  }
  return undefined;
}

export function writeSessionCookie(request: Request, response: Response, session: Session): void {
  response.cookie(COOKIE_NAME, session.token, {
    ...cookieOptions(request),
    expires: session.expiresAt,
  });
}

export function clearSessionCookie(request: Request, response: Response): void {
  response.clearCookie(COOKIE_NAME, cookieOptions(request));
}
