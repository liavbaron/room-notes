export interface PasswordHasher {
  /** Returns a one-way hash, from which the password cannot be read back. */
  hash(password: string): Promise<string>;
  /** Whether the password matches the hash. A hash it cannot read is never a match. */
  verify(password: string, hash: string): Promise<boolean>;
}
