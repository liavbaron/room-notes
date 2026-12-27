import { RateLimitError } from '../errors/errors.js';
import type { Message } from './Message.js';

/** Decides whether a user may post a new message, given the latest messages of the room. */
export interface PostingPolicy {
  /** How many of the room's latest messages, deleted ones included, `check` needs to see. */
  readonly messagesToCheck: number;
  /** Throws RateLimitError when `authorId` may not post now. `latest` is oldest first. */
  check(authorId: string, latest: readonly Message[], now: Date): void;
}

export class NoPostingLimit implements PostingPolicy {
  readonly messagesToCheck = 0;

  check(): void {}
}

const MESSAGES_IN_ROW = 10;
const WITHIN_MS = 60_000;

/**
 * Refuses a message when the room's last 10 messages are all by the user who is
 * posting, and all from the last minute. A message by anyone else ends the run.
 */
export class SpamLimit implements PostingPolicy {
  readonly messagesToCheck = MESSAGES_IN_ROW;

  check(authorId: string, latest: readonly Message[], now: Date): void {
    const isRecentByAuthor = (message: Message) =>
      message.authorId === authorId && now.getTime() - message.sentAt.getTime() < WITHIN_MS;

    const lastInRow = latest.slice(-MESSAGES_IN_ROW);
    if (lastInRow.length === MESSAGES_IN_ROW && lastInRow.every(isRecentByAuthor)) {
      throw new RateLimitError(
        `You sent ${MESSAGES_IN_ROW} messages in a row within a minute. Wait a little, or let someone else write.`,
      );
    }
  }
}
