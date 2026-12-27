import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { PublicRoom } from '../../src/domain/rooms/PublicRoom.js';
import { logInAs, type Browser } from '../support/accounts.js';
import { createTestApp, type TestApp } from '../support/createTestApp.js';
import { anyId } from '../support/matchers.js';

interface MessageBody {
  message: { id: string };
}

interface MessagesBody {
  messages: { id: string; text: string }[];
}

describe('messages', () => {
  const publicMessages = `/api/rooms/${PublicRoom.ID}/messages`;
  let testApp: TestApp;
  let app: Express;
  let liav: Browser;
  let dana: Browser;

  beforeEach(async () => {
    testApp = await createTestApp();
    app = testApp.app;
    liav = await logInAs(app, 'liav');
    dana = await logInAs(app, 'dana');
  });

  function send(browser: Browser, text: string, path = publicMessages) {
    return browser.post(path).send({ text });
  }

  async function sendMany(browser: Browser, count: number): Promise<void> {
    for (let index = 1; index <= count; index += 1) {
      await send(browser, `message ${index}`).expect(201);
    }
  }

  async function texts(browser: Browser, path = publicMessages): Promise<string[]> {
    const response = await browser.get(path).expect(200);
    return (response.body as MessagesBody).messages.map((message) => message.text);
  }

  function messageId(response: request.Response): string {
    return (response.body as MessageBody).message.id;
  }

  it.each([
    ['read messages', () => request(app).get(publicMessages)],
    ['send a message', () => request(app).post(publicMessages).send({ text: 'hi' })],
    ['delete a message', () => request(app).delete(`${publicMessages}/any`)],
  ])('nobody can %s without logging in', async (_action, sendRequest) => {
    expect((await sendRequest()).status).toBe(401);
  });

  describe('writing and reading', () => {
    it('sends a message and returns it with its author and time', async () => {
      const response = await send(liav, 'Hello everyone');

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        message: {
          id: anyId,
          text: 'Hello everyone',
          sentAt: testApp.clock.now().toISOString(),
          author: { id: anyId, username: 'liav' },
          canDelete: true,
        },
      });
    });

    it('shows each reader which messages they may delete', async () => {
      await send(liav, 'from Liav').expect(201);
      await send(dana, 'from Dana').expect(201);

      const response = await dana.get(publicMessages);

      expect(response.body).toMatchObject({
        messages: [
          { text: 'from Liav', author: { username: 'liav' }, canDelete: false },
          { text: 'from Dana', author: { username: 'dana' }, canDelete: true },
        ],
      });
    });

    it.each([
      ['Hebrew', 'שלום לכולם, מה נשמע?'],
      ['mixed Hebrew and English', 'נפגשים ב-Zoom ב-10:00, bring your laptop'],
      ['Hebrew with vowel marks', 'שָׁלוֹם עֲלֵיכֶם'],
      ['several lines and spaces', '  שורה ראשונה\nline two  '],
      ['text that looks like HTML', '<script>alert("hi")</script> & <b>bold</b>'],
    ])('stores and returns %s exactly as written', async (_reason, text) => {
      await send(liav, text).expect(201);

      expect(await texts(dana)).toEqual([text]);
    });

    it.each([
      ['an empty message', { text: '' }],
      ['only spaces', { text: '   ' }],
      ['a message that is too long', { text: 'a'.repeat(2001) }],
      ['no text', {}],
      ['text that is not text', { text: 123 }],
    ])('refuses %s', async (_reason, body) => {
      const response = await liav.post(publicMessages).send(body);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code: 'validation' } });
    });
  });

  describe('the spam limit in the public room', () => {
    const refused = {
      error: {
        code: 'rate_limited',
        message:
          'You sent 10 messages in a row within a minute. Wait a little, or let someone else write.',
      },
    };

    it('lets the 10th message through and refuses the 11th with 429', async () => {
      await sendMany(liav, 10);

      const response = await send(liav, 'number 11');

      expect(response.status).toBe(429);
      expect(response.body).toEqual(refused);
      expect(await texts(liav)).toHaveLength(10);
    });

    it('allows it again after a minute', async () => {
      await sendMany(liav, 10);

      testApp.clock.advance(60_000);

      expect((await send(liav, 'back again')).status).toBe(201);
    });

    it('allows it again after a message by another user', async () => {
      await sendMany(liav, 10);
      await send(dana, 'my turn').expect(201);

      expect((await send(liav, 'thanks')).status).toBe(201);
    });

    it('is not avoided by deleting the messages', async () => {
      await sendMany(liav, 10);
      const response = await liav.get(publicMessages);
      for (const { id } of (response.body as MessagesBody).messages) {
        await liav.delete(`${publicMessages}/${id}`).expect(204);
      }

      expect((await send(liav, 'sneaky')).status).toBe(429);
    });
  });

  describe('private rooms', () => {
    /** Creates a private room and returns its address. */
    async function privateRoom(owner: Browser, name: string): Promise<string> {
      const response = await owner.post('/api/rooms').send({ name }).expect(201);
      return `/api/rooms/${(response.body as { room: { id: string } }).room.id}`;
    }

    it('have no spam limit', async () => {
      const path = `${await privateRoom(liav, 'My notes')}/messages`;

      for (let index = 1; index <= 15; index += 1) {
        await send(liav, `note ${index}`, path).expect(201);
      }

      expect(await texts(liav, path)).toHaveLength(15);
    });

    it('answer a stranger with 404 for reading, writing and deleting', async () => {
      const path = `${await privateRoom(liav, 'Secret')}/messages`;
      const id = messageId(await send(liav, 'secret', path));

      const responses = [
        await dana.get(path),
        await send(dana, 'hi', path),
        await dana.delete(`${path}/${id}`),
      ];

      for (const response of responses) {
        expect(response.status).toBe(404);
        expect(response.body).toEqual({
          error: { code: 'not_found', message: 'Room not found.' },
        });
      }
    });

    it('let members read and write', async () => {
      const room = await privateRoom(liav, 'Team');
      const path = `${room}/messages`;
      await liav.post(`${room}/members`).send({ username: 'dana' }).expect(201);

      await send(dana, 'Hi Liav', path).expect(201);

      expect(await texts(liav, path)).toEqual(['Hi Liav']);
    });
  });

  describe('deleting', () => {
    it('removes the author’s own message', async () => {
      const id = messageId(await send(liav, 'oops'));

      const response = await liav.delete(`${publicMessages}/${id}`);

      expect(response.status).toBe(204);
      expect(await texts(dana)).toEqual([]);
    });

    it('refuses to delete someone else’s message with 403', async () => {
      const id = messageId(await send(liav, 'mine'));

      const response = await dana.delete(`${publicMessages}/${id}`);

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: { code: 'forbidden', message: 'You can delete only your own messages.' },
      });
      expect(await texts(dana)).toEqual(['mine']);
    });

    it('answers 404 for a message that is gone or never existed', async () => {
      const id = messageId(await send(liav, 'once'));
      await liav.delete(`${publicMessages}/${id}`).expect(204);

      for (const path of [`${publicMessages}/${id}`, `${publicMessages}/no-such-message`]) {
        const response = await liav.delete(path);
        expect(response.status).toBe(404);
        expect(response.body).toEqual({
          error: { code: 'not_found', message: 'Message not found.' },
        });
      }
    });
  });
});
