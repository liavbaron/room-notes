import type { UserRepository } from '../../application/ports/UserRepository.js';
import type { User } from '../../domain/users/User.js';
import type { Username } from '../../domain/users/Username.js';
import { UsernameTakenError } from '../../domain/users/UsernameTakenError.js';

/** Keeps users in memory: nothing to install, and everything is gone when the server stops. */
export class InMemoryUserRepository implements UserRepository {
  private readonly byId = new Map<string, User>();
  private readonly byUsername = new Map<string, User>();

  async add(user: User): Promise<void> {
    if (this.byUsername.has(user.username.key)) {
      throw new UsernameTakenError();
    }
    this.byId.set(user.id, user);
    this.byUsername.set(user.username.key, user);
  }

  async findById(id: string): Promise<User | undefined> {
    return this.byId.get(id);
  }

  async findByIds(ids: readonly string[]): Promise<User[]> {
    return ids.flatMap((id) => this.byId.get(id) ?? []);
  }

  async findByUsername(username: Username): Promise<User | undefined> {
    return this.byUsername.get(username.key);
  }
}
