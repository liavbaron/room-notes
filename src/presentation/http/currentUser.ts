import type { Request } from 'express';
import type { AuthService } from '../../application/services/AuthService.js';
import type { User } from '../../domain/users/User.js';
import { readSessionToken } from './sessionCookie.js';

/** Finds the logged-in user who sent the request, or throws UnauthorizedError. */
export type CurrentUser = (request: Request) => Promise<User>;

export function createCurrentUser(authService: AuthService): CurrentUser {
  return (request) => authService.authenticate(readSessionToken(request));
}
