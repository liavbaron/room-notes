import type {
  LatestMessagesQuery,
  MessageRepository,
} from '../../application/ports/MessageRepository.js';
import { Message } from '../../domain/messages/Message.js';
import { MessageText } from '../../domain/messages/MessageText.js';
import type { SqlDatabase } from './SqlDatabase.js';
import { couldBeStored } from './storableText.js';

interface MessageRow {
  id: string;
  room_id: string;
  author_id: string;
  text: string;
  sent_at: Date;
  deleted_at: Date | null;
}

const SELECT_MESSAGES = 'SELECT id, room_id, author_id, text, sent_at, deleted_at FROM messages';

const toMessage = (row: MessageRow) =>
  new Message(
    row.id,
    row.room_id,
    row.author_id,
    MessageText.from(row.text),
    row.sent_at,
    row.deleted_at ?? undefined,
  );

export class PostgresMessageRepository implements MessageRepository {
  constructor(private readonly database: SqlDatabase) {}

  /** A message changes only by being deleted, so that is all saving it again updates. */
  async save(message: Message): Promise<void> {
    await this.database.query(
      `INSERT INTO messages (id, room_id, author_id, text, sent_at, deleted_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET deleted_at = EXCLUDED.deleted_at`,
      [
        message.id,
        message.roomId,
        message.authorId,
        message.text.value,
        message.sentAt,
        message.deletedAt ?? null,
      ],
    );
  }

  async findById(id: string): Promise<Message | undefined> {
    if (!couldBeStored(id)) {
      return undefined;
    }
    const [row] = await this.database.query<MessageRow>(`${SELECT_MESSAGES} WHERE id = $1`, [id]);
    return row && toMessage(row);
  }

  async findLatest(
    roomId: string,
    { count, includeDeleted }: LatestMessagesQuery,
  ): Promise<Message[]> {
    if (count === 0) {
      return [];
    }
    const newestFirst = await this.database.query<MessageRow>(
      `${SELECT_MESSAGES} WHERE room_id = $1 AND ($2 OR deleted_at IS NULL)
       ORDER BY position DESC LIMIT $3`,
      [roomId, includeDeleted, count],
    );
    return newestFirst.reverse().map(toMessage);
  }
}
