import type { Username } from './Username.js';

/** A registered user. The password is kept only as a hash and is never part of what the user sees. */
export class User {
  constructor(
    readonly id: string,
    readonly username: Username,
    readonly passwordHash: string,
  ) {}
}
