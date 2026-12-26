import { checkNewPassword } from '../../domain/users/passwordRules.js';
import { User } from '../../domain/users/User.js';
import { Username } from '../../domain/users/Username.js';
import { UsernameTakenError } from '../../domain/users/UsernameTakenError.js';
import type { IdGenerator } from '../ports/IdGenerator.js';
import type { PasswordHasher } from '../ports/PasswordHasher.js';
import type { UserRepository } from '../ports/UserRepository.js';

export interface UserServiceDependencies {
  users: UserRepository;
  hasher: PasswordHasher;
  ids: IdGenerator;
}

export class UserService {
  private readonly users: UserRepository;
  private readonly hasher: PasswordHasher;
  private readonly ids: IdGenerator;

  constructor({ users, hasher, ids }: UserServiceDependencies) {
    this.users = users;
    this.hasher = hasher;
    this.ids = ids;
  }

  /** Creates an account. The repository refuses a taken username too, in case two requests race. */
  async register(username: string, password: string): Promise<User> {
    const name = Username.from(username);
    checkNewPassword(password);
    if (await this.users.findByUsername(name)) {
      throw new UsernameTakenError();
    }

    const user = new User(this.ids.newId(), name, await this.hasher.hash(password));
    await this.users.add(user);
    return user;
  }
}
