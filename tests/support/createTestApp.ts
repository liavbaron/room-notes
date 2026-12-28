import type { Express } from 'express';
import { createApplication } from '../../src/createApplication.js';
import { createMemoryStorage } from '../../src/infrastructure/memory/createMemoryStorage.js';
import type { Storage } from '../../src/application/ports/Storage.js';
import { FakeClock } from './FakeClock.js';
import { RecordingLogger } from './RecordingLogger.js';

export interface TestApp {
  app: Express;
  clock: FakeClock;
  logger: RecordingLogger;
}

/**
 * The whole application, built exactly as the server builds it, with a clock and a
 * logger the test controls. It keeps its data in memory unless given other storage.
 */
export async function createTestApp(storage: Storage = createMemoryStorage()): Promise<TestApp> {
  // Starts at the real time: the client drops a cookie whose expiry date has already passed.
  const clock = new FakeClock(new Date());
  const logger = new RecordingLogger();
  const app = await createApplication({ logger, clock, storage });
  return { app, clock, logger };
}
