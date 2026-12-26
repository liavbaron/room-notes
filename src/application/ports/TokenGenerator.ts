export interface TokenGenerator {
  /** A new secret token that nobody can guess, such as the key of a session. */
  newToken(): string;
}
