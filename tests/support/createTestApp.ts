import type { Express } from 'express';
import { AuthService } from '../../src/application/services/AuthService.js';
import { UserService } from '../../src/application/services/UserService.js';
import { InMemorySessionRepository } from '../../src/infrastructure/memory/InMemorySessionRepository.js';
import { InMemoryUserRepository } from '../../src/infrastructure/memory/InMemoryUserRepository.js';
import { RandomTokenGenerator } from '../../src/infrastructure/security/RandomTokenGenerator.js';
import { ScryptPasswordHasher } from '../../src/infrastructure/security/ScryptPasswordHasher.js';
import { UuidGenerator } from '../../src/infrastructure/system/UuidGenerator.js';
import { createApp } from '../../src/presentation/http/createApp.js';
import { FakeClock } from './FakeClock.js';
import { RecordingLogger } from './RecordingLogger.js';

export interface TestApp {
  app: Express;
  clock: FakeClock;
  logger: RecordingLogger;
  users: InMemoryUserRepository;
}

/** The whole application, wired like main.ts, but in memory and with a clock the test controls. */
export function createTestApp(): TestApp {
  // Starts at the real time: the client drops a cookie whose expiry date has already passed.
  const clock = new FakeClock(new Date());
  const logger = new RecordingLogger();
  const users = new InMemoryUserRepository();
  const hasher = new ScryptPasswordHasher();

  const app = createApp({
    logger,
    userService: new UserService({ users, hasher, ids: new UuidGenerator() }),
    authService: new AuthService({
      users,
      sessions: new InMemorySessionRepository(),
      hasher,
      tokens: new RandomTokenGenerator(),
      clock,
    }),
  });
  return { app, clock, logger, users };
}
