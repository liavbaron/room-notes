import { describe, expect, it } from 'vitest';
import { RateLimitError } from '../../../../src/domain/errors/errors.js';
import { Message } from '../../../../src/domain/messages/Message.js';
import { MessageText } from '../../../../src/domain/messages/MessageText.js';
import {
  NoPostingLimit,
  SpamLimit,
  type PostingPolicy,
} from '../../../../src/domain/messages/postingPolicies.js';

describe('posting policies', () => {
  const now = new Date('2026-01-01T10:01:00Z');
  const secondsAgo = (seconds: number) => new Date(now.getTime() - seconds * 1000);

  function messages(count: number, authorId: string, sentAt: Date): Message[] {
    return Array.from(
      { length: count },
      (_, index) => new Message(`m${index}`, 'room', authorId, MessageText.from('hi'), sentAt),
    );
  }

  describe('no limit', () => {
    const policy: PostingPolicy = new NoPostingLimit();

    it('needs no earlier messages and allows everything', () => {
      expect(policy.messagesToCheck).toBe(0);
      expect(() => policy.check('liav', messages(50, 'liav', now), now)).not.toThrow();
    });
  });

  describe('the spam limit', () => {
    const policy: PostingPolicy = new SpamLimit();

    it('looks at the last 10 messages', () => {
      expect(policy.messagesToCheck).toBe(10);
    });

    it('allows a 10th message in a row', () => {
      expect(() => policy.check('liav', messages(9, 'liav', secondsAgo(5)), now)).not.toThrow();
    });

    it('refuses an 11th message in a row within a minute', () => {
      expect(() => policy.check('liav', messages(10, 'liav', secondsAgo(5)), now)).toThrow(
        RateLimitError,
      );
    });

    it('explains why the message was refused', () => {
      expect(() => policy.check('liav', messages(10, 'liav', secondsAgo(5)), now)).toThrow(
        'You sent 10 messages in a row within a minute. Wait a little, or let someone else write.',
      );
    });

    it('allows it again once the oldest of the 10 is a minute old', () => {
      const recent = [...messages(1, 'liav', secondsAgo(60)), ...messages(9, 'liav', now)];

      expect(() => policy.check('liav', recent, now)).not.toThrow();
    });

    it('still refuses while the oldest is just under a minute old', () => {
      const recent = [...messages(1, 'liav', secondsAgo(59.999)), ...messages(9, 'liav', now)];

      expect(() => policy.check('liav', recent, now)).toThrow(RateLimitError);
    });

    it('allows it when another user wrote one of the last 10', () => {
      const recent = [...messages(9, 'liav', now), ...messages(1, 'dana', now)];

      expect(() => policy.check('liav', recent, now)).not.toThrow();
    });

    it('counts deleted messages, so deleting is no way around it', () => {
      const recent = messages(10, 'liav', secondsAgo(5));
      for (const message of recent) {
        message.delete('liav', now);
      }

      expect(() => policy.check('liav', recent, now)).toThrow(RateLimitError);
    });

    it('judges only the last 10, even when given more', () => {
      const recent = [...messages(1, 'dana', now), ...messages(10, 'liav', now)];

      expect(() => policy.check('liav', recent, now)).toThrow(RateLimitError);
    });

    it('limits each user on their own: 10 by someone else do not block me', () => {
      expect(() => policy.check('liav', messages(10, 'dana', now), now)).not.toThrow();
    });
  });
});
