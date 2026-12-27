import type { Room } from '../../domain/rooms/Room.js';
import { RoomNotFoundError } from '../../domain/rooms/RoomNotFoundError.js';
import type { RoomRepository } from '../ports/RoomRepository.js';

/**
 * The room, if this user may enter it. A room the user may not enter is reported
 * exactly like one that does not exist, so its existence stays hidden.
 */
export async function findRoomFor(
  rooms: RoomRepository,
  userId: string,
  roomId: string,
): Promise<Room> {
  const room = await rooms.findById(roomId);
  if (!room?.canEnter(userId)) {
    throw new RoomNotFoundError();
  }
  return room;
}
