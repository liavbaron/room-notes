import pg from 'pg';
import type { Logger } from '../../application/ports/Logger.js';
import type { SqlDatabase } from './SqlDatabase.js';

const CONNECT_TIMEOUT_MS = 5_000;

/** A PostgreSQL server reached over the network, through a pool of connections. */
export class PoolDatabase implements SqlDatabase {
  private readonly pool: pg.Pool;

  constructor(connectionString: string, logger: Logger) {
    this.pool = new pg.Pool({ connectionString, connectionTimeoutMillis: CONNECT_TIMEOUT_MS });
    // A connection that breaks, for example when the database restarts, must not stop the server.
    // Only the message is logged: the error also carries the whole connection, secrets included.
    this.pool.on('error', (error) => logger.error('A database connection failed', error.message));
  }

  async query<Row>(sql: string, params: readonly unknown[] = []): Promise<Row[]> {
    const { rows } = await this.pool.query(sql, [...params]);
    return rows as Row[];
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
