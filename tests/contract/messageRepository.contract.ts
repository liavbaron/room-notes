import { beforeEach, describe, expect, it } from 'vitest';
import type { MessageRepository } from '../../src/application/ports/MessageRepository.js';
import { Message } from '../../src/domain/messages/Message.js';
import { MessageText } from '../../src/domain/messages/MessageText.js';

/** What every MessageRepository must do. Each implementation runs this same suite. */
export function describeMessageRepository(
  name: string,
  createRepository: () => Promise<MessageRepository>,
): void {
  describe(`${name} message repository`, () => {
    let messages: MessageRepository;
    const start = new Date('2026-01-01T10:00:00Z');

    beforeEach(async () => {
      messages = await createRepository();
    });

    function message(id: string, roomId = 'room-1', text = `text of ${id}`): Message {
      return new Message(id, roomId, 'author-id', MessageText.from(text), start);
    }

    async function saveAll(...all: Message[]): Promise<void> {
      for (const each of all) {
        await messages.save(each);
      }
    }

    async function load(id: string): Promise<Message> {
      const found = await messages.findById(id);
      if (!found) {
        throw new Error(`Message ${id} was not found`);
      }
      return found;
    }

    const ids = (found: Message[]) => found.map((each) => each.id);
    const visible = (count: number) => ({ count, includeDeleted: false });

    it('finds a stored message with its text, author, room and time', async () => {
      const stored = message('m1');
      await messages.save(stored);

      expect(await messages.findById('m1')).toEqual(stored);
    });

    it.each([
      ['Hebrew', 'שלום לכולם, מה שלומכם?'],
      ['mixed Hebrew and English', 'הפגישה ב-10:00 ב-Zoom, link בהמשך'],
      ['several lines and spaces', '  line one\nline two  '],
    ])('keeps a %s text exactly as written', async (_reason, text) => {
      await messages.save(message('m1', 'room-1', text));

      expect((await messages.findById('m1'))?.text.value).toBe(text);
    });

    it.each(['nothing', 'a\0b'])('finds nothing for the unknown id %j', async (id) => {
      await messages.save(message('m1'));

      expect(await messages.findById(id)).toBeUndefined();
    });

    it('returns the latest messages of a room, oldest first', async () => {
      await saveAll(message('m1'), message('m2'), message('m3'), message('other', 'room-2'));

      expect(ids(await messages.findLatest('room-1', visible(10)))).toEqual(['m1', 'm2', 'm3']);
      expect(ids(await messages.findLatest('room-1', visible(2)))).toEqual(['m2', 'm3']);
      expect(await messages.findLatest('room-1', visible(0))).toEqual([]);
      expect(await messages.findLatest('room-3', visible(10))).toEqual([]);
    });

    it('keeps a deletion, and leaves deleted messages out unless asked for them', async () => {
      await saveAll(message('m1'), message('m2'), message('m3'));
      const deleted = await load('m2');
      deleted.delete('author-id', new Date('2026-01-01T10:05:00Z'));
      await messages.save(deleted);

      expect(ids(await messages.findLatest('room-1', visible(10)))).toEqual(['m1', 'm3']);
      expect(ids(await messages.findLatest('room-1', visible(2)))).toEqual(['m1', 'm3']);
      const withDeleted = await messages.findLatest('room-1', { count: 2, includeDeleted: true });
      expect(ids(withDeleted)).toEqual(['m2', 'm3']);
      expect((await load('m2')).deletedAt).toEqual(new Date('2026-01-01T10:05:00Z'));
    });
  });
}
