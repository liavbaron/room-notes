import type { Session } from '../../domain/sessions/Session.js';

export interface SessionRepository {
  add(session: Session): Promise<void>;
  findByToken(token: string): Promise<Session | undefined>;
  /** Removes the session. Removing one that does not exist is not an error. */
  delete(token: string): Promise<void>;
}
