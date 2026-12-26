import express, { type Express } from 'express';
import type { Logger } from '../../application/ports/Logger.js';
import { createErrorHandler } from './middleware/errorHandler.js';
import { unknownRoute } from './middleware/unknownRoute.js';
import { createHealthRoutes } from './routes/healthRoutes.js';

export interface AppDependencies {
  logger: Logger;
}

export function createApp({ logger }: AppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.use('/api/health', createHealthRoutes());

  app.use(unknownRoute);
  app.use(createErrorHandler(logger));
  return app;
}
