import { UnauthorizedError } from '../../domain/errors/errors.js';
import { Session } from '../../domain/sessions/Session.js';
import type { User } from '../../domain/users/User.js';
import { Username } from '../../domain/users/Username.js';
import type { Clock } from '../ports/Clock.js';
import type { PasswordHasher } from '../ports/PasswordHasher.js';
import type { SessionRepository } from '../ports/SessionRepository.js';
import type { TokenGenerator } from '../ports/TokenGenerator.js';
import type { UserRepository } from '../ports/UserRepository.js';

export const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthServiceDependencies {
  users: UserRepository;
  sessions: SessionRepository;
  hasher: PasswordHasher;
  tokens: TokenGenerator;
  clock: Clock;
}

export interface Login {
  user: User;
  session: Session;
}

export class AuthService {
  private readonly users: UserRepository;
  private readonly sessions: SessionRepository;
  private readonly hasher: PasswordHasher;
  private readonly tokens: TokenGenerator;
  private readonly clock: Clock;
  /** Checked for an unknown username, so that it takes as long as a wrong password. */
  private nobodysHash?: Promise<string>;

  constructor({ users, sessions, hasher, tokens, clock }: AuthServiceDependencies) {
    this.users = users;
    this.sessions = sessions;
    this.hasher = hasher;
    this.tokens = tokens;
    this.clock = clock;
  }

  /** The same error for an unknown username and a wrong password, so neither reveals who has an account. */
  async logIn(username: string, password: string): Promise<Login> {
    const user = await this.findByCredentials(username, password);
    if (!user) {
      throw new UnauthorizedError('Wrong username or password.');
    }

    const session = Session.start(
      this.tokens.newToken(),
      user.id,
      this.clock.now(),
      SESSION_LIFETIME_MS,
    );
    await this.sessions.add(session);
    return { user, session };
  }

  /** Ends the session. Without a valid one there is nothing to end, which is not an error. */
  async logOut(token: string | undefined): Promise<void> {
    if (token) {
      await this.sessions.delete(token);
    }
  }

  /** The user who holds this session token. */
  async authenticate(token: string | undefined): Promise<User> {
    const user = await this.findSessionUser(token);
    if (!user) {
      throw new UnauthorizedError('Please log in.');
    }
    return user;
  }

  private async findSessionUser(token: string | undefined): Promise<User | undefined> {
    if (!token) {
      return undefined;
    }
    const session = await this.sessions.findByToken(token);
    if (!session) {
      return undefined;
    }
    if (session.isExpiredAt(this.clock.now())) {
      await this.sessions.delete(token);
      return undefined;
    }
    return this.users.findById(session.userId);
  }

  private async findByCredentials(username: string, password: string): Promise<User | undefined> {
    const user = Username.isValid(username)
      ? await this.users.findByUsername(Username.from(username))
      : undefined;
    if (!user) {
      this.nobodysHash ??= this.hasher.hash('a password that belongs to nobody');
      await this.hasher.verify(password, await this.nobodysHash);
      return undefined;
    }
    return (await this.hasher.verify(password, user.passwordHash)) ? user : undefined;
  }
}
