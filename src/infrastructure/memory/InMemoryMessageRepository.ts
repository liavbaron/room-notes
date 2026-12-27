import type {
  LatestMessagesQuery,
  MessageRepository,
} from '../../application/ports/MessageRepository.js';
import type { Message } from '../../domain/messages/Message.js';

export class InMemoryMessageRepository implements MessageRepository {
  private readonly byId = new Map<string, Message>();
  /** The ids of each room's messages, in the order they were sent. */
  private readonly idsByRoom = new Map<string, string[]>();

  async save(message: Message): Promise<void> {
    if (!this.byId.has(message.id)) {
      const ids = this.idsByRoom.get(message.roomId) ?? [];
      ids.push(message.id);
      this.idsByRoom.set(message.roomId, ids);
    }
    this.byId.set(message.id, message);
  }

  async findById(id: string): Promise<Message | undefined> {
    return this.byId.get(id);
  }

  /** Walks back from the newest message, so it reads only as many as it returns. */
  async findLatest(
    roomId: string,
    { count, includeDeleted }: LatestMessagesQuery,
  ): Promise<Message[]> {
    const ids = this.idsByRoom.get(roomId) ?? [];
    const latest: Message[] = [];
    for (let index = ids.length - 1; index >= 0 && latest.length < count; index -= 1) {
      const message = this.byId.get(ids[index] ?? '');
      if (message && (includeDeleted || !message.isDeleted)) {
        latest.unshift(message);
      }
    }
    return latest;
  }
}
