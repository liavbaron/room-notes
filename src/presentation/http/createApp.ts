import express, { type Express } from 'express';
import type { Logger } from '../../application/ports/Logger.js';
import type { AuthService } from '../../application/services/AuthService.js';
import type { UserService } from '../../application/services/UserService.js';
import { createErrorHandler } from './middleware/errorHandler.js';
import { unknownRoute } from './middleware/unknownRoute.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import { createHealthRoutes } from './routes/healthRoutes.js';

export interface AppDependencies {
  logger: Logger;
  userService: UserService;
  authService: AuthService;
}

export function createApp({ logger, userService, authService }: AppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.use('/api/health', createHealthRoutes());
  app.use('/api/auth', createAuthRoutes({ userService, authService }));

  app.use(unknownRoute);
  app.use(createErrorHandler(logger));
  return app;
}
