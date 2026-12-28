import type { Logger } from './application/ports/Logger.js';
import type { Storage } from './application/ports/Storage.js';
import { createMemoryStorage } from './infrastructure/memory/createMemoryStorage.js';
import { createPostgresStorage } from './infrastructure/postgres/createPostgresStorage.js';
import { PoolDatabase } from './infrastructure/postgres/PoolDatabase.js';

/**
 * Part of the composition root: the one setting that chooses the database.
 * PostgreSQL when it has an address, memory when not.
 */
export async function openStorage(
  databaseUrl: string | undefined,
  logger: Logger,
): Promise<Storage> {
  if (databaseUrl === undefined) {
    logger.info('Keeping the data in memory: it is lost when the server stops');
    return createMemoryStorage();
  }
  const database = new PoolDatabase(databaseUrl, logger);
  try {
    const storage = await createPostgresStorage(database);
    logger.info('Keeping the data in PostgreSQL');
    return storage;
  } catch (error) {
    // Otherwise its open connection would keep the stopping server alive.
    await database.close();
    throw error;
  }
}
