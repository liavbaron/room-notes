import { Router } from 'express';
import type { AuthService } from '../../../application/services/AuthService.js';
import type { UserService } from '../../../application/services/UserService.js';
import type { CurrentUser } from '../currentUser.js';
import { requireText } from '../requestBody.js';
import { clearSessionCookie, readSessionToken, writeSessionCookie } from '../sessionCookie.js';
import { toUserResponse } from '../userResponse.js';

export function createAuthRoutes(
  userService: UserService,
  authService: AuthService,
  currentUser: CurrentUser,
): Router {
  const router = Router();

  router.post('/register', async (request, response) => {
    const user = await userService.register(
      requireText(request, 'username'),
      requireText(request, 'password'),
    );
    response.status(201).json({ user: toUserResponse(user) });
  });

  router.post('/login', async (request, response) => {
    const { user, session } = await authService.logIn(
      requireText(request, 'username'),
      requireText(request, 'password'),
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
    response.json({ user: toUserResponse(await currentUser(request)) });
  });

  return router;
}
