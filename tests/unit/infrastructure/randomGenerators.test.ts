import { describe, expect, it } from 'vitest';
import { RandomTokenGenerator } from '../../../src/infrastructure/security/RandomTokenGenerator.js';
import { UuidGenerator } from '../../../src/infrastructure/system/UuidGenerator.js';

describe('random generators', () => {
  it('creates a different id every time', () => {
    const generator = new UuidGenerator();
    const ids = new Set(Array.from({ length: 100 }, () => generator.newId()));

    expect(ids.size).toBe(100);
  });

  it('creates long, cookie-safe tokens that never repeat', () => {
    const generator = new RandomTokenGenerator();
    const tokens = Array.from({ length: 100 }, () => generator.newToken());

    expect(new Set(tokens).size).toBe(100);
    for (const token of tokens) {
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
  });
});
