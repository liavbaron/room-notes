import type { User } from '../../domain/users/User.js';

export interface UserResponse {
  id: string;
  username: string;
}

/** What a client may see of a user: never the password hash. */
export function toUserResponse(user: User): UserResponse {
  return { id: user.id, username: user.username.value };
}
