import { ForbiddenError } from '../errors/errors.js';
import type { MessageText } from './MessageText.js';

/**
 * A message in a room. Deleting it only marks it as deleted: it disappears from
 * the room, but still counts towards the spam limit, so deleting is no way around it.
 */
export class Message {
  constructor(
    readonly id: string,
    readonly roomId: string,
    readonly authorId: string,
    readonly text: MessageText,
    readonly sentAt: Date,
    private deletedAtValue?: Date,
  ) {}

  get deletedAt(): Date | undefined {
    return this.deletedAtValue;
  }

  get isDeleted(): boolean {
    return this.deletedAtValue !== undefined;
  }

  canBeDeletedBy(userId: string): boolean {
    return userId === this.authorId;
  }

  delete(requesterId: string, now: Date): void {
    if (!this.canBeDeletedBy(requesterId)) {
      throw new ForbiddenError('You can delete only your own messages.');
    }
    this.deletedAtValue ??= now;
  }
}
