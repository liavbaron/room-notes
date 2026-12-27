import type { Message } from '../../domain/messages/Message.js';

export interface LatestMessagesQuery {
  count: number;
  includeDeleted: boolean;
}

export interface MessageRepository {
  /** Stores a new message, or the changes to an existing one, such as its deletion. */
  save(message: Message): Promise<void>;
  findById(id: string): Promise<Message | undefined>;
  /** The room's latest `count` messages, oldest first, in the order they were sent. */
  findLatest(roomId: string, query: LatestMessagesQuery): Promise<Message[]>;
}
