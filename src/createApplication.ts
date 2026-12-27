import type { Express } from 'express';
import type { Clock } from './application/ports/Clock.js';
import type { Logger } from './application/ports/Logger.js';
import { AuthService } from './application/services/AuthService.js';
import { MessageService } from './application/services/MessageService.js';
import { RoomService } from './application/services/RoomService.js';
import { UserService } from './application/services/UserService.js';
import { InMemoryMessageRepository } from './infrastructure/memory/InMemoryMessageRepository.js';
import { InMemoryRoomRepository } from './infrastructure/memory/InMemoryRoomRepository.js';
import { InMemorySessionRepository } from './infrastructure/memory/InMemorySessionRepository.js';
import { InMemoryUserRepository } from './infrastructure/memory/InMemoryUserRepository.js';
import { RandomTokenGenerator } from './infrastructure/security/RandomTokenGenerator.js';
import { ScryptPasswordHasher } from './infrastructure/security/ScryptPasswordHasher.js';
import { InProcessLock } from './infrastructure/system/InProcessLock.js';
import { UuidGenerator } from './infrastructure/system/UuidGenerator.js';
import { createApp } from './presentation/http/createApp.js';

/** What differs between the real server and the tests. */
export interface Environment {
  logger: Logger;
  clock: Clock;
}

/**
 * The composition root: the only place that chooses concrete implementations
 * and connects them. The server and the tests both build the application here.
 */
export async function createApplication({ logger, clock }: Environment): Promise<Express> {
  const users = new InMemoryUserRepository();
  const hasher = new ScryptPasswordHasher();
  const ids = new UuidGenerator();

  const userService = new UserService(users, hasher, ids);
  const authService = new AuthService(
    users,
    new InMemorySessionRepository(),
    hasher,
    new RandomTokenGenerator(),
    clock,
  );
  const rooms = new InMemoryRoomRepository();
  const roomService = new RoomService(rooms, users, ids);
  await roomService.ensurePublicRoom();
  const messageService = new MessageService(
    rooms,
    new InMemoryMessageRepository(),
    users,
    ids,
    clock,
    new InProcessLock(),
  );

  return createApp({ logger, userService, authService, roomService, messageService });
}
