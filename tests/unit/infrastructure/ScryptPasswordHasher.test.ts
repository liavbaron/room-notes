import { describe, expect, it } from 'vitest';
import { ScryptPasswordHasher } from '../../../src/infrastructure/security/ScryptPasswordHasher.js';

describe('ScryptPasswordHasher', () => {
  const hasher = new ScryptPasswordHasher();
  const password = 'correct horse battery';

  it('never keeps the password as text', async () => {
    const hash = await hasher.hash(password);

    expect(hash).not.toContain(password);
    expect(hash).not.toContain(Buffer.from(password).toString('base64'));
    expect(hash).not.toContain(Buffer.from(password).toString('hex'));
  });

  it('accepts the right password', async () => {
    const hash = await hasher.hash(password);

    expect(await hasher.verify(password, hash)).toBe(true);
  });

  it('refuses a wrong password, even one that differs only slightly', async () => {
    const hash = await hasher.hash(password);

    expect(await hasher.verify('correct horse batterY', hash)).toBe(false);
    expect(await hasher.verify('', hash)).toBe(false);
  });

  it('gives the same password a different hash each time', async () => {
    const first = await hasher.hash(password);
    const second = await hasher.hash(password);

    expect(first).not.toBe(second);
    expect(await hasher.verify(password, first)).toBe(true);
    expect(await hasher.verify(password, second)).toBe(true);
  });

  it('works with a Hebrew password', async () => {
    const hash = await hasher.hash('סיסמה סודית');

    expect(await hasher.verify('סיסמה סודית', hash)).toBe(true);
    expect(await hasher.verify('סיסמה סודיח', hash)).toBe(false);
  });

  it.each(['', 'not a hash', 'scrypt$1$2$3$abc$def', 'md5$abc$def'])(
    'treats an unreadable hash as no match: "%s"',
    async (badHash) => {
      expect(await hasher.verify(password, badHash)).toBe(false);
    },
  );
});
