import type { SqlDatabase } from './SqlDatabase.js';

/**
 * The tables. Each one belongs to a single repository, and the rules about the
 * data stay in the domain: the database only stores it and keeps it consistent.
 * `position` keeps the order things were saved in, which times alone cannot,
 * since two messages can share a millisecond.
 */
const TABLES = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    username_key TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS rooms (
    position BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('public', 'private')),
    name TEXT NOT NULL,
    owner_id TEXT,
    CHECK ((type = 'private') = (owner_id IS NOT NULL))
  )`,
  `CREATE TABLE IF NOT EXISTS room_members (
    position BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    room_id TEXT NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    PRIMARY KEY (room_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    position BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    text TEXT NOT NULL,
    sent_at TIMESTAMPTZ NOT NULL,
    deleted_at TIMESTAMPTZ
  )`,
  'CREATE INDEX IF NOT EXISTS messages_of_room ON messages (room_id, position)',
];

/** Creates the tables on the first start against an empty database; later starts change nothing. */
export async function createSchema(database: SqlDatabase): Promise<void> {
  for (const table of TABLES) {
    await database.query(table);
  }
}
