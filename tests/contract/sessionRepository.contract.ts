import { beforeEach, describe, expect, it } from 'vitest';
import type { SessionRepository } from '../../src/application/ports/SessionRepository.js';
import { Session } from '../../src/domain/sessions/Session.js';

/** What every SessionRepository must do. Each implementation runs this same suite. */
export function describeSessionRepository(
  name: string,
  createRepository: () => Promise<SessionRepository>,
): void {
  describe(`${name} session repository`, () => {
    let sessions: SessionRepository;
    const expiresAt = new Date('2026-01-08T10:00:00Z');

    beforeEach(async () => {
      sessions = await createRepository();
    });

    it('finds a stored session by its token', async () => {
      const session = new Session('token-1', 'user-1', expiresAt);
      await sessions.add(session);

      expect(await sessions.findByToken('token-1')).toEqual(session);
    });

    it('finds nothing for an unknown token', async () => {
      await sessions.add(new Session('token-1', 'user-1', expiresAt));

      expect(await sessions.findByToken('token-2')).toBeUndefined();
    });

    it('forgets a deleted session, and leaves the others', async () => {
      await sessions.add(new Session('token-1', 'user-1', expiresAt));
      await sessions.add(new Session('token-2', 'user-1', expiresAt));

      await sessions.delete('token-1');

      expect(await sessions.findByToken('token-1')).toBeUndefined();
      expect(await sessions.findByToken('token-2')).toBeDefined();
    });

    it('accepts deleting a session that does not exist', async () => {
      await expect(sessions.delete('nothing')).resolves.toBeUndefined();
    });
  });
}
