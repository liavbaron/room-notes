import { beforeEach, describe, expect, it } from 'vitest';
import type { RoomRepository } from '../../src/application/ports/RoomRepository.js';
import { PrivateRoom } from '../../src/domain/rooms/PrivateRoom.js';
import { PublicRoom } from '../../src/domain/rooms/PublicRoom.js';
import type { Room } from '../../src/domain/rooms/Room.js';
import { RoomName } from '../../src/domain/rooms/RoomName.js';

/** What every RoomRepository must do. Each implementation runs this same suite. */
export function describeRoomRepository(
  name: string,
  createRepository: () => Promise<RoomRepository>,
): void {
  describe(`${name} room repository`, () => {
    let rooms: RoomRepository;

    beforeEach(async () => {
      rooms = await createRepository();
    });

    function privateRoom(id: string, roomName = 'Study group'): PrivateRoom {
      return new PrivateRoom(id, RoomName.from(roomName), 'owner-id');
    }

    async function load(id: string): Promise<Room> {
      const room = await rooms.findById(id);
      if (!room) {
        throw new Error(`Room ${id} was not found`);
      }
      return room;
    }

    it('finds the public room as a public room', async () => {
      await rooms.save(new PublicRoom());

      const found = await load(PublicRoom.ID);

      expect(found).toBeInstanceOf(PublicRoom);
      expect(found.canEnter('anyone')).toBe(true);
    });

    it('finds a private room with its name, creator and members', async () => {
      const room = privateRoom('room-1', 'קבוצת לימוד');
      room.addMember('owner-id', 'member-id');
      await rooms.save(room);

      const found = await load('room-1');

      expect(found).toBeInstanceOf(PrivateRoom);
      expect(found.name.value).toBe('קבוצת לימוד');
      expect(found.memberIds).toEqual(['owner-id', 'member-id']);
      expect(found.canAddMembers('owner-id')).toBe(true);
    });

    it('keeps a member added after the room was first saved', async () => {
      await rooms.save(privateRoom('room-1'));

      const room = await load('room-1');
      room.addMember('owner-id', 'member-id');
      await rooms.save(room);

      expect((await load('room-1')).canEnter('member-id')).toBe(true);
    });

    it.each(['nothing', 'a\0b'])('finds nothing for the unknown id %j', async (id) => {
      await rooms.save(privateRoom('room-1'));

      expect(await rooms.findById(id)).toBeUndefined();
    });

    it('lists every room once, in the order they were first saved', async () => {
      await rooms.save(new PublicRoom());
      await rooms.save(privateRoom('room-1'));
      await rooms.save(privateRoom('room-2'));
      await rooms.save(privateRoom('room-1'));

      const ids = (await rooms.findAll()).map((room) => room.id);

      expect(ids).toEqual([PublicRoom.ID, 'room-1', 'room-2']);
    });
  });
}
