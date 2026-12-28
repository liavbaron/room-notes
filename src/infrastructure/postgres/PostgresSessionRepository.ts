import type { SessionRepository } from '../../application/ports/SessionRepository.js';
import { Session } from '../../domain/sessions/Session.js';
import type { SqlDatabase } from './SqlDatabase.js';

interface SessionRow {
  token: string;
  user_id: string;
  expires_at: Date;
}

export class PostgresSessionRepository implements SessionRepository {
  constructor(private readonly database: SqlDatabase) {}

  async add(session: Session): Promise<void> {
    await this.database.query(
      'INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)',
      [session.token, session.userId, session.expiresAt],
    );
  }

  async findByToken(token: string): Promise<Session | undefined> {
    const [row] = await this.database.query<SessionRow>(
      'SELECT token, user_id, expires_at FROM sessions WHERE token = $1',
      [token],
    );
    return row && new Session(row.token, row.user_id, row.expires_at);
  }

  async delete(token: string): Promise<void> {
    await this.database.query('DELETE FROM sessions WHERE token = $1', [token]);
  }
}
