import { Router } from 'express';
import type { AuthService } from '../../../application/services/AuthService.js';
import type { UserService } from '../../../application/services/UserService.js';
import { requireText } from '../requestBody.js';
import { clearSessionCookie, readSessionToken, writeSessionCookie } from '../sessionCookie.js';
import { toUserResponse } from '../userResponse.js';

export interface AuthRoutesDependencies {
  userService: UserService;
  authService: AuthService;
}

export function createAuthRoutes({ userService, authService }: AuthRoutesDependencies): Router {
  const router = Router();

  router.post('/register', async (request, response) => {
    const body: unknown = request.body;
    const user = await userService.register(
      requireText(body, 'username'),
      requireText(body, 'password'),
    );
    response.status(201).json({ user: toUserResponse(user) });
  });

  router.post('/login', async (request, response) => {
    const body: unknown = request.body;
    const { user, session } = await authService.logIn(
      requireText(body, 'username'),
      requireText(body, 'password'),
    );
    writeSessionCookie(request, response, session);
    response.json({ user: toUserResponse(user) });
  });

  router.post('/logout', async (request, response) => {
    await authService.logOut(readSessionToken(request));
    clearSessionCookie(request, response);
    response.status(204).end();
  });

  router.get('/me', async (request, response) => {
    const user = await authService.authenticate(readSessionToken(request));
    response.json({ user: toUserResponse(user) });
  });

  return router;
}
