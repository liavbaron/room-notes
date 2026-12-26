import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { PublicRoom } from '../../src/domain/rooms/PublicRoom.js';
import { logInAs, register, type Browser } from '../support/accounts.js';
import { createTestApp } from '../support/createTestApp.js';
import { anyId } from '../support/matchers.js';

interface RoomBody {
  room: { id: string };
}

describe('rooms', () => {
  let app: Express;
  let liav: Browser;
  let dana: Browser;

  beforeEach(async () => {
    ({ app } = await createTestApp());
    liav = await logInAs(app, 'liav');
    dana = await logInAs(app, 'dana');
  });

  async function createRoom(owner: Browser, name: string): Promise<string> {
    const response = await owner.post('/api/rooms').send({ name }).expect(201);
    return (response.body as RoomBody).room.id;
  }

  const notFound = { error: { code: 'not_found', message: 'Room not found.' } };

  describe('without logging in', () => {
    it.each([
      ['list the rooms', () => request(app).get('/api/rooms')],
      ['create a room', () => request(app).post('/api/rooms').send({ name: 'Notes' })],
      ['open the public room', () => request(app).get(`/api/rooms/${PublicRoom.ID}`)],
      [
        'add a member',
        () => request(app).post('/api/rooms/any/members').send({ username: 'dana' }),
      ],
    ])('nobody can %s', async (_action, send) => {
      const response = await send();

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: { code: 'unauthorized', message: 'Please log in.' } });
    });
  });

  describe('the public room', () => {
    it('is listed for every user', async () => {
      const response = await dana.get('/api/rooms');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        rooms: [{ id: PublicRoom.ID, name: 'Public room', type: 'public' }],
      });
    });

    it('opens for every user, with no member list and nothing to add', async () => {
      const response = await dana.get(`/api/rooms/${PublicRoom.ID}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        room: {
          id: PublicRoom.ID,
          name: 'Public room',
          type: 'public',
          canAddMembers: false,
          members: [],
        },
      });
    });

    it.each(['dana', 'nobody'])('refuses the new member "%s"', async (username) => {
      const response = await liav.post(`/api/rooms/${PublicRoom.ID}/members`).send({ username });

      expect(response.status).toBe(403);
    });
  });

  describe('creating a room', () => {
    it('creates a private room that the creator can open and add members to', async () => {
      const created = await liav.post('/api/rooms').send({ name: 'My notes' });

      expect(created.status).toBe(201);
      expect(created.body).toEqual({ room: { id: anyId, name: 'My notes', type: 'private' } });

      const roomId = (created.body as RoomBody).room.id;
      const opened = await liav.get(`/api/rooms/${roomId}`);
      expect(opened.body).toEqual({
        room: {
          id: roomId,
          name: 'My notes',
          type: 'private',
          canAddMembers: true,
          members: [{ id: anyId, username: 'liav' }],
        },
      });
    });

    it.each([
      ['Hebrew', 'הערות אישיות'],
      ['mixed Hebrew and English', 'פרויקט React - שלב 3'],
    ])('keeps a %s name exactly as written', async (_language, name) => {
      const roomId = await createRoom(liav, name);

      const response = await liav.get(`/api/rooms/${roomId}`);

      expect(response.body).toMatchObject({ room: { name } });
    });

    it.each([
      ['an empty name', { name: '' }],
      ['a name of spaces', { name: '   ' }],
      ['a name of invisible characters', { name: '\u200B' }],
      ['a name that is too long', { name: 'a'.repeat(51) }],
      ['no name', {}],
      ['a name that is not text', { name: 7 }],
    ])('refuses %s', async (_reason, body) => {
      const response = await liav.post('/api/rooms').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code: 'validation' } });
    });
  });

  describe('a private room and a stranger', () => {
    it('is missing from the stranger’s list', async () => {
      await createRoom(liav, 'Secret');

      const response = await dana.get('/api/rooms');

      expect(response.body).toEqual({
        rooms: [{ id: PublicRoom.ID, name: 'Public room', type: 'public' }],
      });
    });

    it('answers the stranger with 404, exactly like a room that does not exist', async () => {
      const roomId = await createRoom(liav, 'Secret');

      const existing = await dana.get(`/api/rooms/${roomId}`);
      const missing = await dana.get('/api/rooms/no-such-room');

      expect(existing.status).toBe(404);
      expect(existing.body).toEqual(notFound);
      expect(missing.status).toBe(404);
      expect(missing.body).toEqual(notFound);
    });

    it('answers a stranger who tries to add a member with 404 too', async () => {
      const roomId = await createRoom(liav, 'Secret');

      const response = await dana.post(`/api/rooms/${roomId}/members`).send({ username: 'dana' });

      expect(response.status).toBe(404);
      expect(response.body).toEqual(notFound);
    });
  });

  describe('adding members', () => {
    it('lets the creator add a user, who then sees and opens the room', async () => {
      const roomId = await createRoom(liav, 'Team');

      const added = await liav.post(`/api/rooms/${roomId}/members`).send({ username: 'dana' });

      expect(added.status).toBe(201);
      expect(added.body).toEqual({ member: { id: anyId, username: 'dana' } });
      expect((await dana.get('/api/rooms')).body).toMatchObject({
        rooms: [{ id: PublicRoom.ID }, { id: roomId, name: 'Team' }],
      });
      const opened = await dana.get(`/api/rooms/${roomId}`);
      expect(opened.body).toMatchObject({
        room: {
          canAddMembers: false,
          members: [{ username: 'liav' }, { username: 'dana' }],
        },
      });
    });

    it('lets only the creator add members: a member gets 403', async () => {
      const roomId = await createRoom(liav, 'Team');
      await liav.post(`/api/rooms/${roomId}/members`).send({ username: 'dana' }).expect(201);
      await register(app, 'omer');

      const response = await dana.post(`/api/rooms/${roomId}/members`).send({ username: 'omer' });

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: { code: 'forbidden', message: 'Only the creator of this room can add members.' },
      });
    });

    it('gives a member who is not the creator 403 for a username that nobody has, too', async () => {
      const roomId = await createRoom(liav, 'Team');
      await liav.post(`/api/rooms/${roomId}/members`).send({ username: 'dana' }).expect(201);

      const response = await dana.post(`/api/rooms/${roomId}/members`).send({ username: 'nobody' });

      expect(response.status).toBe(403);
    });

    it('refuses a username that nobody has', async () => {
      const roomId = await createRoom(liav, 'Team');

      const response = await liav.post(`/api/rooms/${roomId}/members`).send({ username: 'nobody' });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        error: { code: 'not_found', message: 'There is no user with this username.' },
      });
    });

    it('refuses someone who is already a member', async () => {
      const roomId = await createRoom(liav, 'Team');

      const response = await liav.post(`/api/rooms/${roomId}/members`).send({ username: 'liav' });

      expect(response.status).toBe(409);
    });

    it.each([
      ['no username', {}],
      ['an invalid username', { username: 'not valid!' }],
    ])('refuses a request with %s', async (_reason, body) => {
      const roomId = await createRoom(liav, 'Team');

      const response = await liav.post(`/api/rooms/${roomId}/members`).send(body);

      expect(response.status).toBe(400);
    });
  });

  it('serves as personal notes: a room nobody else was added to stays with its creator', async () => {
    const roomId = await createRoom(liav, 'My notes');

    expect((await liav.get(`/api/rooms/${roomId}`)).status).toBe(200);
    expect((await dana.get(`/api/rooms/${roomId}`)).status).toBe(404);
  });
});
