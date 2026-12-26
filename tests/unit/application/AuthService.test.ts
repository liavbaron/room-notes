import { beforeEach, describe, expect, it } from 'vitest';
import type { PasswordHasher } from '../../../src/application/ports/PasswordHasher.js';
import { AuthService, SESSION_LIFETIME_MS } from '../../../src/application/services/AuthService.js';
import { UserService } from '../../../src/application/services/UserService.js';
import { UnauthorizedError } from '../../../src/domain/errors/errors.js';
import { InMemorySessionRepository } from '../../../src/infrastructure/memory/InMemorySessionRepository.js';
import { InMemoryUserRepository } from '../../../src/infrastructure/memory/InMemoryUserRepository.js';
import { RandomTokenGenerator } from '../../../src/infrastructure/security/RandomTokenGenerator.js';
import { ScryptPasswordHasher } from '../../../src/infrastructure/security/ScryptPasswordHasher.js';
import { UuidGenerator } from '../../../src/infrastructure/system/UuidGenerator.js';
import { FakeClock } from '../../support/FakeClock.js';

/** Counts how many passwords it checks, to show that an unknown username costs the same work. */
class CountingHasher implements PasswordHasher {
  verifications = 0;
  private readonly real = new ScryptPasswordHasher();

  hash(password: string): Promise<string> {
    return this.real.hash(password);
  }

  verify(password: string, hash: string): Promise<boolean> {
    this.verifications += 1;
    return this.real.verify(password, hash);
  }
}

describe('AuthService', () => {
  const WRONG_LOGIN = 'Wrong username or password.';
  let clock: FakeClock;
  let hasher: CountingHasher;
  let sessions: InMemorySessionRepository;
  let auth: AuthService;

  beforeEach(async () => {
    clock = new FakeClock();
    hasher = new CountingHasher();
    sessions = new InMemorySessionRepository();
    const users = new InMemoryUserRepository();
    auth = new AuthService({ users, sessions, hasher, tokens: new RandomTokenGenerator(), clock });

    await new UserService({ users, hasher, ids: new UuidGenerator() }).register(
      'liav',
      'secret-password',
    );
  });

  describe('logging in', () => {
    it('starts a session for the right password', async () => {
      const { user, session } = await auth.logIn('liav', 'secret-password');

      expect(user.username.value).toBe('liav');
      expect(session.userId).toBe(user.id);
      expect(await sessions.findByToken(session.token)).toEqual(session);
    });

    it('accepts the username in any letter case', async () => {
      const { user } = await auth.logIn('LIAV', 'secret-password');

      expect(user.username.value).toBe('liav');
    });

    it('refuses a wrong password', async () => {
      await expect(auth.logIn('liav', 'wrong-password')).rejects.toThrow(
        new UnauthorizedError(WRONG_LOGIN),
      );
    });

    it('refuses an unknown username with the same message as a wrong password', async () => {
      await expect(auth.logIn('dana', 'secret-password')).rejects.toThrow(
        new UnauthorizedError(WRONG_LOGIN),
      );
    });

    it('checks a password even for an unknown username, so the response time reveals nothing', async () => {
      await auth.logIn('dana', 'secret-password').catch(() => undefined);

      expect(hasher.verifications).toBe(1);
    });

    it('refuses an invalid username with the same message', async () => {
      await expect(auth.logIn('not valid!', 'secret-password')).rejects.toThrow(
        new UnauthorizedError(WRONG_LOGIN),
      );
    });

    it('gives every login its own session', async () => {
      const first = await auth.logIn('liav', 'secret-password');
      const second = await auth.logIn('liav', 'secret-password');

      expect(first.session.token).not.toBe(second.session.token);
    });
  });

  describe('recognizing a logged-in user', () => {
    it('finds the user of a valid session', async () => {
      const { session } = await auth.logIn('liav', 'secret-password');

      const user = await auth.authenticate(session.token);

      expect(user.username.value).toBe('liav');
    });

    it.each([
      ['no token', undefined],
      ['an empty token', ''],
      ['an unknown token', 'made-up-token'],
    ])('refuses %s', async (_reason, token) => {
      await expect(auth.authenticate(token)).rejects.toThrow(UnauthorizedError);
    });

    it('accepts a session until it expires, and then forgets it', async () => {
      const { session } = await auth.logIn('liav', 'secret-password');

      clock.advance(SESSION_LIFETIME_MS - 1);
      await expect(auth.authenticate(session.token)).resolves.toBeDefined();

      clock.advance(1);
      await expect(auth.authenticate(session.token)).rejects.toThrow(UnauthorizedError);
      expect(await sessions.findByToken(session.token)).toBeUndefined();
    });
  });

  describe('logging out', () => {
    it('ends the session', async () => {
      const { session } = await auth.logIn('liav', 'secret-password');

      await auth.logOut(session.token);

      await expect(auth.authenticate(session.token)).rejects.toThrow(UnauthorizedError);
    });

    it('ends only that session, so other devices stay logged in', async () => {
      const laptop = await auth.logIn('liav', 'secret-password');
      const phone = await auth.logIn('liav', 'secret-password');

      await auth.logOut(laptop.session.token);

      await expect(auth.authenticate(phone.session.token)).resolves.toBeDefined();
    });

    it.each([undefined, 'made-up-token'])('does nothing for the token %o', async (token) => {
      await expect(auth.logOut(token)).resolves.toBeUndefined();
    });
  });
});
