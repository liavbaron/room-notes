import type { Express } from 'express';
import type { Clock } from './application/ports/Clock.js';
import type { Logger } from './application/ports/Logger.js';
import { AuthService } from './application/services/AuthService.js';
import { MessageService } from './application/services/MessageService.js';
import { RoomService } from './application/services/RoomService.js';
import { UserService } from './application/services/UserService.js';
import { RandomTokenGenerator } from './infrastructure/security/RandomTokenGenerator.js';
import { ScryptPasswordHasher } from './infrastructure/security/ScryptPasswordHasher.js';
import type { Storage } from './application/ports/Storage.js';
import { InProcessLock } from './infrastructure/system/InProcessLock.js';
import { UuidGenerator } from './infrastructure/system/UuidGenerator.js';
import { createApp } from './presentation/http/createApp.js';

/** What differs between the real server and the tests. */
export interface Environment {
  logger: Logger;
  clock: Clock;
  storage: Storage;
}

/**
 * The composition root, with openStorage, which chooses the database: it chooses
 * the other implementations and connects them. The server and the tests both
 * build the application here.
 */
export async function createApplication({
  logger,
  clock,
  storage: { users, sessions, rooms, messages },
}: Environment): Promise<Express> {
  const hasher = new ScryptPasswordHasher();
  const ids = new UuidGenerator();
  // The application runs as one server, so changes to one room take turns inside it.
  const lock = new InProcessLock();

  const userService = new UserService(users, hasher, ids);
  const authService = new AuthService(users, sessions, hasher, new RandomTokenGenerator(), clock);
  const roomService = new RoomService(rooms, users, ids, lock);
  await roomService.ensurePublicRoom();
  const messageService = new MessageService(rooms, messages, users, ids, clock, lock);

  return createApp({ logger, userService, authService, roomService, messageService });
}
