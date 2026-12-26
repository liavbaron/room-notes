import type { SessionRepository } from '../../application/ports/SessionRepository.js';
import type { Session } from '../../domain/sessions/Session.js';

export class InMemorySessionRepository implements SessionRepository {
  private readonly byToken = new Map<string, Session>();

  async add(session: Session): Promise<void> {
    this.byToken.set(session.token, session);
  }

  async findByToken(token: string): Promise<Session | undefined> {
    return this.byToken.get(token);
  }

  async delete(token: string): Promise<void> {
    this.byToken.delete(token);
  }
}
