import { fileURLToPath } from 'node:url';
import express, { type Express } from 'express';
import type { Logger } from '../../application/ports/Logger.js';
import type { AuthService } from '../../application/services/AuthService.js';
import type { MessageService } from '../../application/services/MessageService.js';
import type { RoomService } from '../../application/services/RoomService.js';
import type { UserService } from '../../application/services/UserService.js';
import { createCurrentUser } from './currentUser.js';
import { createErrorHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { unknownRoute } from './middleware/unknownRoute.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import { createHealthRoutes } from './routes/healthRoutes.js';
import { createMessageRoutes } from './routes/messageRoutes.js';
import { createRoomRoutes } from './routes/roomRoutes.js';

/** The web pages: plain HTML, CSS and JavaScript, served as they are. The same path works from src and dist. */
const PAGES_FOLDER = fileURLToPath(new URL('../../../public', import.meta.url));

export interface AppDependencies {
  logger: Logger;
  userService: UserService;
  authService: AuthService;
  roomService: RoomService;
  messageService: MessageService;
}

export function createApp({
  logger,
  userService,
  authService,
  roomService,
  messageService,
}: AppDependencies): Express {
  const currentUser = createCurrentUser(authService);
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(express.json());

  app.use('/api/health', createHealthRoutes());
  app.use('/api/auth', createAuthRoutes(userService, authService, currentUser));
  app.use('/api/rooms', createRoomRoutes(roomService, currentUser));
  app.use('/api/rooms', createMessageRoutes(messageService, currentUser));
  app.use(express.static(PAGES_FOLDER));

  app.use(unknownRoute);
  app.use(createErrorHandler(logger));
  return app;
}
