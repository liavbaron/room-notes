import { randomBytes } from 'node:crypto';
import type { TokenGenerator } from '../../application/ports/TokenGenerator.js';

/** 32 random bytes from the operating system's secure source, safe to put in a cookie. */
export class RandomTokenGenerator implements TokenGenerator {
  newToken(): string {
    return randomBytes(32).toString('base64url');
  }
}
