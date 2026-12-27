import type { User } from '../../domain/users/User.js';
import type { Username } from '../../domain/users/Username.js';

export interface UserRepository {
  /**
   * Stores a new user. Throws UsernameTakenError if the username already belongs
   * to someone, even when two registrations arrive at the same moment.
   */
  add(user: User): Promise<void>;
  findById(id: string): Promise<User | undefined>;
  /** The users with these ids, in the same order. An id that belongs to nobody is skipped. */
  findByIds(ids: readonly string[]): Promise<User[]>;
  /** Finds the user regardless of letter case: "Liav" finds "liav". */
  findByUsername(username: Username): Promise<User | undefined>;
}
