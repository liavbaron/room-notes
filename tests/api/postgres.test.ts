import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { PublicRoom } from '../../src/domain/rooms/PublicRoom.js';
import { createPostgresStorage } from '../../src/infrastructure/postgres/createPostgresStorage.js';
import { logIn, logInAs, PASSWORD, register } from '../support/accounts.js';
import { createTestApp } from '../support/createTestApp.js';
import { useTestDatabase } from '../support/postgres.js';
import { createRoom, type MessageBody, type MessagesBody } from '../support/responses.js';

// The API tests run on memory. These check, end to end, the parts that a database changes.
describe('the application on PostgreSQL', () => {
  const { database, emptyStorage } = useTestDatabase();
  const publicMessages = `/api/rooms/${PublicRoom.ID}/messages`;

  it('keeps users, logins, rooms, members and messages when the server restarts', async () => {
    const before = (await createTestApp(await emptyStorage())).app;
    const liav = await logInAs(before, 'liav');
    await register(before, 'dana');
    const roomPath = `/api/rooms/${await createRoom(liav, 'קבוצת לימוד')}`;
    await liav.post(`${roomPath}/members`).send({ username: 'dana' }).expect(201);
    await liav.post(`${roomPath}/messages`).send({ text: 'נשמר אחרי הפעלה מחדש' }).expect(201);
    const removed = await liav.post(`${roomPath}/messages`).send({ text: 'deleted' }).expect(201);
    await liav.delete(`${roomPath}/messages/${(removed.body as MessageBody).message.id}`);
    const login = await request(before)
      .post('/api/auth/login')
      .send({ username: 'liav', password: PASSWORD })
      .expect(200);

    const after = (await createTestApp(await createPostgresStorage(database()))).app;

    await request(after)
      .get('/api/auth/me')
      .set('Cookie', login.get('Set-Cookie') ?? [])
      .expect(200);
    const dana = await logIn(after, 'dana');
    const room = await dana.get(roomPath).expect(200);
    expect(room.body).toMatchObject({ room: { name: 'קבוצת לימוד' } });
    const messages = await dana.get(`${roomPath}/messages`).expect(200);
    expect((messages.body as MessagesBody).messages.map(({ text }) => text)).toEqual([
      'נשמר אחרי הפעלה מחדש',
    ]);
  });

  it('accepts only 10 of 30 messages sent to the public room at the same moment', async () => {
    const { app } = await createTestApp(await emptyStorage());
    const liav = await logInAs(app, 'liav');

    const responses = await Promise.all(
      Array.from({ length: 30 }, (_, index) =>
        liav.post(publicMessages).send({ text: `message ${index}` }),
      ),
    );

    const statuses = responses.map(({ status }) => status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(10);
    expect(statuses.filter((status) => status === 429)).toHaveLength(20);
  });

  it('keeps every member added at the same moment, and each only once', async () => {
    const { app } = await createTestApp(await emptyStorage());
    const liav = await logInAs(app, 'liav');
    const usernames = ['dana', 'noa', 'omer', 'dana'];
    for (const username of new Set(usernames)) {
      await register(app, username);
    }
    const roomPath = `/api/rooms/${await createRoom(liav, 'Team')}`;

    const responses = await Promise.all(
      usernames.map((username) => liav.post(`${roomPath}/members`).send({ username })),
    );

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 201, 201, 409]);
    const room = await liav.get(roomPath).expect(200);
    expect(room.body).toMatchObject({ room: { members: { length: 4 } } });
  });
});
