import type { Browser } from './accounts.js';

/** The shapes of the response bodies that the API tests read. */
export interface RoomBody {
  room: { id: string };
}

export interface MessageBody {
  message: { id: string };
}

export interface MessagesBody {
  messages: { id: string; text: string }[];
}

/** Creates a private room as this user and returns its id. */
export async function createRoom(owner: Browser, name: string): Promise<string> {
  const response = await owner.post('/api/rooms').send({ name }).expect(201);
  return (response.body as RoomBody).room.id;
}
