import { describe, expect, it } from 'vitest';
import { ConflictError, ForbiddenError } from '../../../../src/domain/errors/errors.js';
import { NoPostingLimit, SpamLimit } from '../../../../src/domain/messages/postingPolicies.js';
import { PrivateRoom } from '../../../../src/domain/rooms/PrivateRoom.js';
import { PublicRoom } from '../../../../src/domain/rooms/PublicRoom.js';
import type { Room } from '../../../../src/domain/rooms/Room.js';
import { RoomName } from '../../../../src/domain/rooms/RoomName.js';

describe('rooms', () => {
  const owner = 'owner-id';
  const member = 'member-id';
  const stranger = 'stranger-id';

  function privateRoom(): PrivateRoom {
    return new PrivateRoom('room-1', RoomName.from('Study group'), owner);
  }

  describe('the public room', () => {
    const room: Room = new PublicRoom();

    it('lets every user in', () => {
      expect(room.canEnter(owner)).toBe(true);
      expect(room.canEnter(stranger)).toBe(true);
    });

    it('has a fixed id, a name and its type', () => {
      expect(room.id).toBe(PublicRoom.ID);
      expect(room.name.value).toBe('Public room');
      expect(room.type).toBe('public');
    });

    it('limits how many messages one may post in a row', () => {
      expect(room.postingPolicy).toBeInstanceOf(SpamLimit);
    });

    it('lists no members, and nobody may add one', () => {
      expect(room.memberIds).toEqual([]);
      expect(room.canAddMembers(owner)).toBe(false);
      expect(() => room.checkCanAddMembers(owner)).toThrow(ForbiddenError);
      expect(() => room.addMember(owner, member)).toThrow(ForbiddenError);
    });
  });

  describe('a private room', () => {
    it('starts with its creator as the only member, which makes it a personal notebook', () => {
      const room = privateRoom();

      expect(room.type).toBe('private');
      expect(room.memberIds).toEqual([owner]);
      expect(room.canEnter(owner)).toBe(true);
    });

    it('has no posting limit', () => {
      expect(privateRoom().postingPolicy).toBeInstanceOf(NoPostingLimit);
    });

    it('keeps strangers out', () => {
      expect(privateRoom().canEnter(stranger)).toBe(false);
    });

    it('lets its creator add a member, who can then enter', () => {
      const room = privateRoom();

      room.addMember(owner, member);

      expect(room.canEnter(member)).toBe(true);
      expect(room.memberIds).toEqual([owner, member]);
    });

    it('lets only its creator add members', () => {
      const room = privateRoom();
      room.addMember(owner, member);

      expect(room.canAddMembers(owner)).toBe(true);
      expect(room.canAddMembers(member)).toBe(false);
      expect(() => room.checkCanAddMembers(owner)).not.toThrow();
      expect(() => room.checkCanAddMembers(member)).toThrow(ForbiddenError);
      expect(() => room.addMember(member, stranger)).toThrow(
        new ForbiddenError('Only the creator of this room can add members.'),
      );
      expect(room.canEnter(stranger)).toBe(false);
    });

    it('refuses to add someone who is already a member', () => {
      const room = privateRoom();
      room.addMember(owner, member);

      expect(() => room.addMember(owner, member)).toThrow(ConflictError);
      expect(() => room.addMember(owner, owner)).toThrow(ConflictError);
    });

    it('cannot have its members changed from outside', () => {
      const room = privateRoom();

      (room.memberIds as string[]).push(stranger);

      expect(room.canEnter(stranger)).toBe(false);
    });
  });
});
