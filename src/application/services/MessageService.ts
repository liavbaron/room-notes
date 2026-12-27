import { Message } from '../../domain/messages/Message.js';
import { MessageNotFoundError } from '../../domain/messages/MessageNotFoundError.js';
import { MessageText } from '../../domain/messages/MessageText.js';
import type { User } from '../../domain/users/User.js';
import type { Clock } from '../ports/Clock.js';
import type { IdGenerator } from '../ports/IdGenerator.js';
import type { Lock } from '../ports/Lock.js';
import type { MessageRepository } from '../ports/MessageRepository.js';
import type { RoomRepository } from '../ports/RoomRepository.js';
import type { UserRepository } from '../ports/UserRepository.js';
import { findRoomFor } from './roomAccess.js';

/** How many of a room's messages are shown, counting back from the latest. */
const MESSAGES_SHOWN = 100;

export interface MessageWithAuthor {
  message: Message;
  author: User;
}

export class MessageService {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly messages: MessageRepository,
    private readonly users: UserRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly lock: Lock,
  ) {}

  /** The room's latest messages, oldest first. Deleted messages are not shown. */
  async listMessages(userId: string, roomId: string): Promise<MessageWithAuthor[]> {
    const room = await findRoomFor(this.rooms, userId, roomId);
    const messages = await this.messages.findLatest(room.id, {
      count: MESSAGES_SHOWN,
      includeDeleted: false,
    });
    const authorIds = [...new Set(messages.map((message) => message.authorId))];
    const authors = new Map(
      (await this.users.findByIds(authorIds)).map((author) => [author.id, author]),
    );
    return messages.map((message) => {
      const author = authors.get(message.authorId);
      if (!author) {
        throw new Error(`Message ${message.id} has no author: the stored data is inconsistent`);
      }
      return { message, author };
    });
  }

  /**
   * Posts a message, if the room's posting policy allows it now. Posts to one room
   * run one at a time, so that many sent at once cannot all pass the spam check.
   */
  async postMessage(authorId: string, roomId: string, text: string): Promise<Message> {
    const room = await findRoomFor(this.rooms, authorId, roomId);
    const messageText = MessageText.from(text);

    return this.lock.run(room.id, async () => {
      const now = this.clock.now();
      const policy = room.postingPolicy;
      const latest = await this.messages.findLatest(room.id, {
        count: policy.messagesToCheck,
        includeDeleted: true,
      });
      policy.check(authorId, latest, now);

      const message = new Message(this.ids.newId(), room.id, authorId, messageText, now);
      await this.messages.save(message);
      return message;
    });
  }

  /** Deletes the user's own message. It stays stored, so it still counts towards the spam limit. */
  async deleteMessage(userId: string, roomId: string, messageId: string): Promise<void> {
    const room = await findRoomFor(this.rooms, userId, roomId);
    const message = await this.messages.findById(messageId);
    if (!message || message.roomId !== room.id || message.isDeleted) {
      throw new MessageNotFoundError();
    }

    message.delete(userId, this.clock.now());
    await this.messages.save(message);
  }
}
