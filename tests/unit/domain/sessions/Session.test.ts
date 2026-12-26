import { describe, expect, it } from 'vitest';
import { Session } from '../../../../src/domain/sessions/Session.js';

describe('Session', () => {
  const start = new Date('2026-01-01T10:00:00Z');
  const lifetimeMs = 60_000;

  it('expires one lifetime after it starts', () => {
    const session = Session.start('token', 'user-1', start, lifetimeMs);

    expect(session.expiresAt).toEqual(new Date('2026-01-01T10:01:00Z'));
  });

  it('is valid until it expires, and not from that moment on', () => {
    const session = Session.start('token', 'user-1', start, lifetimeMs);

    expect(session.isExpiredAt(new Date('2026-01-01T10:00:59.999Z'))).toBe(false);
    expect(session.isExpiredAt(new Date('2026-01-01T10:01:00Z'))).toBe(true);
  });

  it('belongs to the user it was started for', () => {
    const session = Session.start('token', 'user-1', start, lifetimeMs);

    expect(session.token).toBe('token');
    expect(session.userId).toBe('user-1');
  });
});
