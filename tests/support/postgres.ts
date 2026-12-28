import { afterAll, beforeAll } from 'vitest';
import type { Storage } from '../../src/application/ports/Storage.js';
import { createPostgresStorage } from '../../src/infrastructure/postgres/createPostgresStorage.js';
import { PgliteDatabase } from './PgliteDatabase.js';

export interface TestDatabase {
  /** The database, once the test file has started. */
  database: () => PgliteDatabase;
  /** The storage, with every table emptied, for a test that starts from nothing. */
  emptyStorage: () => Promise<Storage>;
}

/** Opens a PGlite database once for the test file, creates the tables, and closes it at the end. */
export function useTestDatabase(): TestDatabase {
  let database: PgliteDatabase | undefined;
  let storage: Storage | undefined;

  beforeAll(async () => {
    database = await PgliteDatabase.create();
    storage = await createPostgresStorage(database);
  });
  afterAll(async () => {
    await database?.close();
  });

  const use = () => {
    if (!database || !storage) {
      throw new Error('The test database is used before it was opened');
    }
    return { database, storage };
  };

  return {
    database: () => use().database,
    emptyStorage: async () => {
      const { database, storage } = use();
      await emptyTables(database);
      return storage;
    },
  };
}

async function emptyTables(database: PgliteDatabase): Promise<void> {
  const tables = await database.query<{ name: string }>(
    'SELECT quote_ident(tablename) AS name FROM pg_tables WHERE schemaname = current_schema()',
  );
  await database.query(`TRUNCATE ${tables.map(({ name }) => name).join(', ')} RESTART IDENTITY`);
}
