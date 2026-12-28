import type { Storage } from '../../application/ports/Storage.js';
import { PostgresMessageRepository } from './PostgresMessageRepository.js';
import { PostgresRoomRepository } from './PostgresRoomRepository.js';
import { PostgresSessionRepository } from './PostgresSessionRepository.js';
import { PostgresUserRepository } from './PostgresUserRepository.js';
import { createSchema } from './schema.js';
import type { SqlDatabase } from './SqlDatabase.js';

/** Storage in PostgreSQL, which keeps the data when the server stops. */
export async function createPostgresStorage(database: SqlDatabase): Promise<Storage> {
  await createSchema(database);
  return {
    users: new PostgresUserRepository(database),
    sessions: new PostgresSessionRepository(database),
    rooms: new PostgresRoomRepository(database),
    messages: new PostgresMessageRepository(database),
    close: () => database.close(),
  };
}
