import { describe, expect, it } from 'vitest';
import { ForbiddenError } from '../../../../src/domain/errors/errors.js';
import { Message } from '../../../../src/domain/messages/Message.js';
import { MessageText } from '../../../../src/domain/messages/MessageText.js';

describe('Message', () => {
  const sentAt = new Date('2026-01-01T10:00:00Z');
  const later = new Date('2026-01-01T10:05:00Z');

  function message(): Message {
    return new Message('message-1', 'room-1', 'author-id', MessageText.from('Hello'), sentAt);
  }

  it('records who wrote it, where and when', () => {
    const written = message();

    expect(written.roomId).toBe('room-1');
    expect(written.authorId).toBe('author-id');
    expect(written.text.value).toBe('Hello');
    expect(written.sentAt).toEqual(sentAt);
    expect(written.isDeleted).toBe(false);
  });

  it('can be deleted by its author only', () => {
    const written = message();

    expect(written.canBeDeletedBy('author-id')).toBe(true);
    expect(written.canBeDeletedBy('someone-else')).toBe(false);
    expect(() => written.delete('someone-else', later)).toThrow(
      new ForbiddenError('You can delete only your own messages.'),
    );
    expect(written.isDeleted).toBe(false);
  });

  it('remembers when its author deleted it', () => {
    const written = message();

    written.delete('author-id', later);

    expect(written.isDeleted).toBe(true);
    expect(written.deletedAt).toEqual(later);
  });
});
