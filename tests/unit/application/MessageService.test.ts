import { setTimeout as delay } from 'node:timers/promises';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LatestMessagesQuery } from '../../../src/application/ports/MessageRepository.js';
import { MessageService } from '../../../src/application/services/MessageService.js';
import { RoomService } from '../../../src/application/services/RoomService.js';
import {
  ForbiddenError,
  RateLimitError,
  ValidationError,
} from '../../../src/domain/errors/errors.js';
import { MessageNotFoundError } from '../../../src/domain/messages/MessageNotFoundError.js';
import { PublicRoom } from '../../../src/domain/rooms/PublicRoom.js';
import { RoomNotFoundError } from '../../../src/domain/rooms/RoomNotFoundError.js';
import { User } from '../../../src/domain/users/User.js';
import { Username } from '../../../src/domain/users/Username.js';
import { InMemoryMessageRepository } from '../../../src/infrastructure/memory/InMemoryMessageRepository.js';
import { InMemoryRoomRepository } from '../../../src/infrastructure/memory/InMemoryRoomRepository.js';
import { InMemoryUserRepository } from '../../../src/infrastructure/memory/InMemoryUserRepository.js';
import { InProcessLock } from '../../../src/infrastructure/system/InProcessLock.js';
import { UuidGenerator } from '../../../src/infrastructure/system/UuidGenerator.js';
import { FakeClock } from '../../support/FakeClock.js';

/**
 * A store whose answers take a moment to arrive, like a real database's. Requests
 * that overlap all read the messages before any of them saves, which is when a
 * spam check without a lock would let them all through.
 */
class SlowMessageRepository extends InMemoryMessageRepository {
  override async findLatest(roomId: string, query: LatestMessagesQuery) {
    const latest = await super.findLatest(roomId, query);
    await delay(5);
    return latest;
  }
}

describe('MessageService', () => {
  const liav = new User('liav-id', Username.from('liav'), 'hash');
  const dana = new User('dana-id', Username.from('dana'), 'hash');
  const SPAM_REFUSED = 'You sent 10 messages in a row within a minute.';
  let clock: FakeClock;
  let roomService: RoomService;
  let service: MessageService;

  beforeEach(async () => {
    clock = new FakeClock();
    const rooms = new InMemoryRoomRepository();
    const users = new InMemoryUserRepository();
    await users.add(liav);
    await users.add(dana);
    const ids = new UuidGenerator();
    roomService = new RoomService(rooms, users, ids);
    await roomService.ensurePublicRoom();
    service = new MessageService(
      rooms,
      new SlowMessageRepository(),
      users,
      ids,
      clock,
      new InProcessLock(),
    );
  });

  async function post(user: User, count: number, roomId = PublicRoom.ID): Promise<void> {
    for (let index = 1; index <= count; index += 1) {
      await service.postMessage(user.id, roomId, `message ${index}`);
    }
  }

  const textsIn = async (roomId: string, viewer = liav) =>
    (await service.listMessages(viewer.id, roomId)).map(({ message }) => message.text.value);

  describe('writing and reading', () => {
    it('shows the messages of a room, oldest first, with their authors', async () => {
      await service.postMessage(liav.id, PublicRoom.ID, 'Hello');
      clock.advance(1000);
      await service.postMessage(dana.id, PublicRoom.ID, 'Hi Liav');

      const messages = await service.listMessages(dana.id, PublicRoom.ID);

      expect(
        messages.map(({ message, author }) => [author.username.value, message.text.value]),
      ).toEqual([
        ['liav', 'Hello'],
        ['dana', 'Hi Liav'],
      ]);
      expect(messages[1]?.message.sentAt).toEqual(clock.now());
    });

    it.each([
      ['Hebrew', 'שלום לכולם'],
      ['mixed Hebrew and English', 'מחר יש בחינה ב-TypeScript!'],
      ['several lines', 'שורה ראשונה\nsecond line'],
    ])('keeps %s text exactly as written', async (_reason, text) => {
      await service.postMessage(liav.id, PublicRoom.ID, text);

      expect(await textsIn(PublicRoom.ID)).toEqual([text]);
    });

    it('reports a message whose author cannot be found, instead of hiding it', async () => {
      await service.postMessage('ghost-id', PublicRoom.ID, 'who wrote this?');

      await expect(service.listMessages(liav.id, PublicRoom.ID)).rejects.toThrow(/has no author/);
    });

    it('refuses an empty message', async () => {
      await expect(service.postMessage(liav.id, PublicRoom.ID, '   ')).rejects.toThrow(
        ValidationError,
      );
    });

    it('shows only the latest 100 messages', async () => {
      await post(dana, 1);
      for (let index = 1; index <= 100; index += 1) {
        await service.postMessage(index % 2 ? liav.id : dana.id, PublicRoom.ID, `n${index}`);
      }

      const texts = await textsIn(PublicRoom.ID);

      expect(texts).toHaveLength(100);
      expect(texts[0]).toBe('n1');
      expect(texts[99]).toBe('n100');
    });
  });

  describe('private rooms', () => {
    it('hide their messages from strangers as if the room did not exist', async () => {
      const room = await roomService.createRoom(liav.id, 'My notes');
      await service.postMessage(liav.id, room.id, 'a secret');

      await expect(service.listMessages(dana.id, room.id)).rejects.toThrow(RoomNotFoundError);
      await expect(service.postMessage(dana.id, room.id, 'let me in')).rejects.toThrow(
        RoomNotFoundError,
      );
    });

    it('let members read and write', async () => {
      const room = await roomService.createRoom(liav.id, 'Team');
      await roomService.addMember(liav.id, room.id, 'dana');

      await service.postMessage(dana.id, room.id, 'Hi team');

      expect(await textsIn(room.id)).toEqual(['Hi team']);
    });

    it('have no spam limit', async () => {
      const room = await roomService.createRoom(liav.id, 'My notes');

      await post(liav, 30, room.id);

      expect(await textsIn(room.id)).toHaveLength(30);
    });
  });

  describe('the spam limit in the public room', () => {
    it('allows 10 messages in a row and refuses the 11th', async () => {
      await post(liav, 10);

      await expect(service.postMessage(liav.id, PublicRoom.ID, 'one more')).rejects.toThrow(
        RateLimitError,
      );
      await expect(service.postMessage(liav.id, PublicRoom.ID, 'one more')).rejects.toThrow(
        SPAM_REFUSED,
      );
      expect(await textsIn(PublicRoom.ID)).toHaveLength(10);
    });

    it('allows it again a minute after the first of the 10', async () => {
      await post(liav, 10);

      clock.advance(60_000);

      await expect(service.postMessage(liav.id, PublicRoom.ID, 'back')).resolves.toBeDefined();
    });

    it('still refuses just before that minute is over', async () => {
      await post(liav, 10);

      clock.advance(59_999);

      await expect(service.postMessage(liav.id, PublicRoom.ID, 'too soon')).rejects.toThrow(
        RateLimitError,
      );
    });

    it('starts counting again after a message by someone else', async () => {
      await post(liav, 10);
      await service.postMessage(dana.id, PublicRoom.ID, 'my turn');

      await expect(service.postMessage(liav.id, PublicRoom.ID, 'thanks')).resolves.toBeDefined();
    });

    it('does not stop the other users', async () => {
      await post(liav, 10);

      await expect(service.postMessage(dana.id, PublicRoom.ID, 'hello')).resolves.toBeDefined();
    });

    it('cannot be bypassed by sending many messages at the same moment', async () => {
      const results = await Promise.allSettled(
        Array.from({ length: 30 }, (_, index) =>
          service.postMessage(liav.id, PublicRoom.ID, `burst ${index}`),
        ),
      );

      const accepted = results.filter((result) => result.status === 'fulfilled');
      expect(accepted).toHaveLength(10);
      expect(await textsIn(PublicRoom.ID)).toHaveLength(10);
    });

    it('counts deleted messages, so deleting them does not help', async () => {
      await post(liav, 10);
      for (const { message } of await service.listMessages(liav.id, PublicRoom.ID)) {
        await service.deleteMessage(liav.id, PublicRoom.ID, message.id);
      }

      await expect(service.postMessage(liav.id, PublicRoom.ID, 'sneaky')).rejects.toThrow(
        RateLimitError,
      );
      expect(await textsIn(PublicRoom.ID)).toEqual([]);
    });
  });

  describe('deleting', () => {
    async function postOne(user: User, roomId = PublicRoom.ID) {
      return service.postMessage(user.id, roomId, 'to delete');
    }

    it('removes the author’s own message from the room', async () => {
      const message = await postOne(liav);

      await service.deleteMessage(liav.id, PublicRoom.ID, message.id);

      expect(await textsIn(PublicRoom.ID)).toEqual([]);
    });

    it('refuses to delete someone else’s message', async () => {
      const message = await postOne(liav);

      await expect(service.deleteMessage(dana.id, PublicRoom.ID, message.id)).rejects.toThrow(
        ForbiddenError,
      );
      expect(await textsIn(PublicRoom.ID)).toHaveLength(1);
    });

    it.each([
      ['an unknown message', async () => 'no-such-message'],
      [
        'a message that is already deleted',
        async () => {
          const message = await postOne(liav);
          await service.deleteMessage(liav.id, PublicRoom.ID, message.id);
          return message.id;
        },
      ],
    ])('answers %s with not found', async (_reason, messageId) => {
      await expect(
        service.deleteMessage(liav.id, PublicRoom.ID, await messageId()),
      ).rejects.toThrow(MessageNotFoundError);
    });

    it('finds a message only in its own room', async () => {
      const room = await roomService.createRoom(liav.id, 'My notes');
      const message = await postOne(liav, room.id);

      await expect(service.deleteMessage(liav.id, PublicRoom.ID, message.id)).rejects.toThrow(
        MessageNotFoundError,
      );
    });

    it('answers a stranger to a private room with room not found', async () => {
      const room = await roomService.createRoom(liav.id, 'My notes');
      const message = await postOne(liav, room.id);

      await expect(service.deleteMessage(dana.id, room.id, message.id)).rejects.toThrow(
        RoomNotFoundError,
      );
    });
  });
});
