import type { SessionRepository } from '../../application/ports/SessionRepository.js';
import type { Session } from '../../domain/sessions/Session.js';

export class InMemorySessionRepository implements SessionRepository {
  private readonly byToken = new Map<string, Session>();

  add(session: Session): Promise<void> {
    this.byToken.set(session.token, session);
    return Promise.resolve();
  }

  findByToken(token: string): Promise<Session | undefined> {
    return Promise.resolve(this.byToken.get(token));
  }

  delete(token: string): Promise<void> {
    this.byToken.delete(token);
    return Promise.resolve();
  }
}
