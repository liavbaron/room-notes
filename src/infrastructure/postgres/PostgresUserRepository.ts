import type { UserRepository } from '../../application/ports/UserRepository.js';
import { User } from '../../domain/users/User.js';
import { Username } from '../../domain/users/Username.js';
import { UsernameTakenError } from '../../domain/users/UsernameTakenError.js';
import type { SqlDatabase } from './SqlDatabase.js';

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
}

const SELECT_USERS = 'SELECT id, username, password_hash FROM users';

const toUser = (row: UserRow) => new User(row.id, Username.from(row.username), row.password_hash);

export class PostgresUserRepository implements UserRepository {
  constructor(private readonly database: SqlDatabase) {}

  async add(user: User): Promise<void> {
    // The unique username_key decides between two registrations that arrive at the same moment.
    const added = await this.database.query(
      `INSERT INTO users (id, username, username_key, password_hash) VALUES ($1, $2, $3, $4)
       ON CONFLICT (username_key) DO NOTHING RETURNING id`,
      [user.id, user.username.value, user.username.key, user.passwordHash],
    );
    if (added.length === 0) {
      throw new UsernameTakenError();
    }
  }

  async findById(id: string): Promise<User | undefined> {
    const [user] = await this.findByIds([id]);
    return user;
  }

  async findByIds(ids: readonly string[]): Promise<User[]> {
    const rows = await this.database.query<UserRow>(`${SELECT_USERS} WHERE id = ANY($1::text[])`, [
      ids,
    ]);
    const byId = new Map(rows.map((row) => [row.id, toUser(row)]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  async findByUsername(username: Username): Promise<User | undefined> {
    const [row] = await this.database.query<UserRow>(`${SELECT_USERS} WHERE username_key = $1`, [
      username.key,
    ]);
    return row && toUser(row);
  }
}
