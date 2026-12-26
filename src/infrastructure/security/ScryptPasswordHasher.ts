import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import type { PasswordHasher } from '../../application/ports/PasswordHasher.js';

const ALGORITHM = 'scrypt';
/** The cost settings recommended for scrypt: slow enough to make guessing expensive. */
const COST = { N: 16_384, r: 8, p: 1 };
const SALT_BYTES = 16;
const KEY_BYTES = 64;

/**
 * Hashes passwords with scrypt, built into Node.js. Each hash gets its own random
 * salt, and the stored text records the settings, in the form
 * "scrypt$N$r$p$salt$key", so that the settings can change without breaking old hashes.
 */
export class ScryptPasswordHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    const key = await deriveKey(password, salt, KEY_BYTES, COST);
    return [
      ALGORITHM,
      COST.N,
      COST.r,
      COST.p,
      salt.toString('base64'),
      key.toString('base64'),
    ].join('$');
  }

  async verify(password: string, hash: string): Promise<boolean> {
    const stored = parse(hash);
    if (!stored) {
      return false;
    }
    try {
      const key = await deriveKey(password, stored.salt, stored.key.length, stored.cost);
      return timingSafeEqual(key, stored.key);
    } catch {
      return false;
    }
  }
}

interface StoredHash {
  cost: ScryptOptions;
  salt: Buffer;
  key: Buffer;
}

function parse(hash: string): StoredHash | undefined {
  const [algorithm, N, r, p, salt, key, ...rest] = hash.split('$');
  if (algorithm !== ALGORITHM || !salt || !key || rest.length > 0) {
    return undefined;
  }
  const stored = {
    cost: { N: Number(N), r: Number(r), p: Number(p) },
    salt: Buffer.from(salt, 'base64'),
    key: Buffer.from(key, 'base64'),
  };
  return stored.key.length > 0 ? stored : undefined;
}

/**
 * The same password typed on two devices can arrive in two Unicode forms, for
 * example a Hebrew letter with a vowel mark, so it is normalized before hashing.
 */
function deriveKey(
  password: string,
  salt: Buffer,
  keyBytes: number,
  cost: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFC'), salt, keyBytes, cost, (error, key) => {
      if (error) {
        reject(error);
      } else {
        resolve(key);
      }
    });
  });
}
