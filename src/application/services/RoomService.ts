import { NotFoundError } from '../../domain/errors/errors.js';
import { PrivateRoom } from '../../domain/rooms/PrivateRoom.js';
import { PublicRoom } from '../../domain/rooms/PublicRoom.js';
import type { Room } from '../../domain/rooms/Room.js';
import { RoomName } from '../../domain/rooms/RoomName.js';
import type { User } from '../../domain/users/User.js';
import { Username } from '../../domain/users/Username.js';
import type { IdGenerator } from '../ports/IdGenerator.js';
import type { Lock } from '../ports/Lock.js';
import type { RoomRepository } from '../ports/RoomRepository.js';
import type { UserRepository } from '../ports/UserRepository.js';
import { findRoomFor } from './roomAccess.js';

export interface RoomDetails {
  room: Room;
  members: User[];
}

export class RoomService {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly users: UserRepository,
    private readonly ids: IdGenerator,
    private readonly lock: Lock,
  ) {}

  /** Creates the public room the first time the application starts. */
  async ensurePublicRoom(): Promise<void> {
    if (!(await this.rooms.findById(PublicRoom.ID))) {
      await this.rooms.save(new PublicRoom());
    }
  }

  /** The rooms this user may enter. */
  async listRooms(userId: string): Promise<Room[]> {
    const rooms = await this.rooms.findAll();
    return rooms.filter((room) => room.canEnter(userId));
  }

  /** Every room a user creates is private, with the creator as its first member. */
  async createRoom(ownerId: string, name: string): Promise<Room> {
    const room = new PrivateRoom(this.ids.newId(), RoomName.from(name), ownerId);
    await this.rooms.save(room);
    return room;
  }

  async getRoom(userId: string, roomId: string): Promise<RoomDetails> {
    const room = await findRoomFor(this.rooms, userId, roomId);
    return { room, members: await this.users.findByIds(room.memberIds) };
  }

  /**
   * Adds the user with this username to the room, and returns that user. The
   * permission is checked before the username, so whoever may not add members
   * gets the same answer for every username. Additions to one room take turns,
   * so two at the same moment cannot overwrite each other.
   */
  async addMember(requesterId: string, roomId: string, username: string): Promise<User> {
    const room = await findRoomFor(this.rooms, requesterId, roomId);
    room.checkCanAddMembers(requesterId);
    const member = await this.users.findByUsername(Username.from(username));
    if (!member) {
      throw new NotFoundError('There is no user with this username.');
    }

    return this.lock.run(room.id, async () => {
      // Loaded again inside the lock, so it holds the members added just before.
      const current = await findRoomFor(this.rooms, requesterId, room.id);
      current.addMember(requesterId, member.id);
      await this.rooms.save(current);
      return member;
    });
  }
}
