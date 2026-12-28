import { PGlite } from '@electric-sql/pglite';
import type { SqlDatabase } from '../../src/infrastructure/postgres/SqlDatabase.js';

/** A real PostgreSQL that runs inside the test process, so `npm test` needs nothing installed. */
export class PgliteDatabase implements SqlDatabase {
  private constructor(private readonly database: PGlite) {}

  static async create(): Promise<PgliteDatabase> {
    return new PgliteDatabase(await PGlite.create());
  }

  async query<Row>(sql: string, params: readonly unknown[] = []): Promise<Row[]> {
    const { rows } = await this.database.query<Row>(sql, [...params]);
    return rows;
  }

  async close(): Promise<void> {
    await this.database.close();
  }
}
