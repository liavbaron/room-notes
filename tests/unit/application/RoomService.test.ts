import { beforeEach, describe, expect, it } from 'vitest';
import { RoomService } from '../../../src/application/services/RoomService.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../src/domain/errors/errors.js';
import { PublicRoom } from '../../../src/domain/rooms/PublicRoom.js';
import { RoomNotFoundError } from '../../../src/domain/rooms/RoomNotFoundError.js';
import { User } from '../../../src/domain/users/User.js';
import { Username } from '../../../src/domain/users/Username.js';
import { InMemoryRoomRepository } from '../../../src/infrastructure/memory/InMemoryRoomRepository.js';
import { InMemoryUserRepository } from '../../../src/infrastructure/memory/InMemoryUserRepository.js';
import { InProcessLock } from '../../../src/infrastructure/system/InProcessLock.js';
import { UuidGenerator } from '../../../src/infrastructure/system/UuidGenerator.js';

describe('RoomService', () => {
  const liav = new User('liav-id', Username.from('liav'), 'hash');
  const dana = new User('dana-id', Username.from('dana'), 'hash');
  const omer = new User('omer-id', Username.from('omer'), 'hash');
  let rooms: InMemoryRoomRepository;
  let service: RoomService;

  beforeEach(async () => {
    rooms = new InMemoryRoomRepository();
    const users = new InMemoryUserRepository();
    for (const user of [liav, dana, omer]) {
      await users.add(user);
    }
    service = new RoomService(rooms, users, new UuidGenerator(), new InProcessLock());
    await service.ensurePublicRoom();
  });

  describe('the public room', () => {
    it('is created only once, even when it is set up again', async () => {
      await service.ensurePublicRoom();

      const ids = (await rooms.findAll()).map((room) => room.id);
      expect(ids).toEqual([PublicRoom.ID]);
    });

    it('is open to every user', async () => {
      const { room } = await service.getRoom(omer.id, PublicRoom.ID);

      expect(room.type).toBe('public');
    });
  });

  describe('creating a room', () => {
    it('creates a private room with its creator as the only member', async () => {
      const room = await service.createRoom(liav.id, 'My notes');

      const details = await service.getRoom(liav.id, room.id);
      expect(details.room.name.value).toBe('My notes');
      expect(details.members).toEqual([liav]);
    });

    it('keeps a Hebrew name exactly as written', async () => {
      const room = await service.createRoom(liav.id, 'הערות שלי');

      expect((await service.getRoom(liav.id, room.id)).room.name.value).toBe('הערות שלי');
    });

    it('refuses an empty name', async () => {
      await expect(service.createRoom(liav.id, '  ')).rejects.toThrow(ValidationError);
    });
  });

  describe('listing rooms', () => {
    it('shows each user the public room and the private rooms they belong to', async () => {
      const liavsRoom = await service.createRoom(liav.id, 'Liav and Dana');
      await service.addMember(liav.id, liavsRoom.id, 'dana');
      await service.createRoom(omer.id, 'Omer only');

      const namesFor = async (userId: string) =>
        (await service.listRooms(userId)).map((room) => room.name.value);

      expect(await namesFor(liav.id)).toEqual(['Public room', 'Liav and Dana']);
      expect(await namesFor(dana.id)).toEqual(['Public room', 'Liav and Dana']);
      expect(await namesFor(omer.id)).toEqual(['Public room', 'Omer only']);
    });
  });

  describe('opening a room', () => {
    it('hides a private room from a stranger as if it did not exist', async () => {
      const room = await service.createRoom(liav.id, 'Secret');

      const asStranger = service.getRoom(dana.id, room.id);
      const unknownRoom = service.getRoom(dana.id, 'no-such-room');

      await expect(asStranger).rejects.toThrow(RoomNotFoundError);
      await expect(unknownRoom).rejects.toThrow(RoomNotFoundError);
    });

    it('lists the members of a private room by username', async () => {
      const room = await service.createRoom(liav.id, 'Team');
      await service.addMember(liav.id, room.id, 'dana');

      const { members } = await service.getRoom(dana.id, room.id);

      expect(members.map((member) => member.username.value)).toEqual(['liav', 'dana']);
    });
  });

  describe('adding a member', () => {
    it('lets the creator add a user by username, in any letter case', async () => {
      const room = await service.createRoom(liav.id, 'Team');

      const added = await service.addMember(liav.id, room.id, 'DANA');

      expect(added).toEqual(dana);
      await expect(service.getRoom(dana.id, room.id)).resolves.toBeDefined();
    });

    it('refuses a member who is not the creator', async () => {
      const room = await service.createRoom(liav.id, 'Team');
      await service.addMember(liav.id, room.id, 'dana');

      await expect(service.addMember(dana.id, room.id, 'omer')).rejects.toThrow(ForbiddenError);
      await expect(service.getRoom(omer.id, room.id)).rejects.toThrow(RoomNotFoundError);
    });

    it.each([
      ['a username that nobody has', 'nobody'],
      ['an invalid username', 'not valid!'],
    ])(
      'refuses a member who is not the creator before looking at %s',
      async (_reason, username) => {
        const room = await service.createRoom(liav.id, 'Team');
        await service.addMember(liav.id, room.id, 'dana');

        await expect(service.addMember(dana.id, room.id, username)).rejects.toThrow(ForbiddenError);
      },
    );

    it('answers a stranger as if the room did not exist', async () => {
      const room = await service.createRoom(liav.id, 'Team');

      await expect(service.addMember(dana.id, room.id, 'dana')).rejects.toThrow(RoomNotFoundError);
    });

    it('refuses a username that nobody has', async () => {
      const room = await service.createRoom(liav.id, 'Team');

      await expect(service.addMember(liav.id, room.id, 'nobody')).rejects.toThrow(
        new NotFoundError('There is no user with this username.'),
      );
    });

    it('refuses someone who is already a member', async () => {
      const room = await service.createRoom(liav.id, 'Team');
      await service.addMember(liav.id, room.id, 'dana');

      await expect(service.addMember(liav.id, room.id, 'dana')).rejects.toThrow(ConflictError);
    });

    it.each(['dana', 'nobody'])('refuses to add "%s" to the public room', async (username) => {
      await expect(service.addMember(liav.id, PublicRoom.ID, username)).rejects.toThrow(
        ForbiddenError,
      );
    });
  });
});
