import { ConflictError, ForbiddenError } from '../errors/errors.js';
import { NoPostingLimit } from '../messages/postingPolicies.js';
import { Room } from './Room.js';
import type { RoomName } from './RoomName.js';

/**
 * A room for its members only. Its creator is always a member, and is the only
 * one who may add others. With no one else in it, it serves as personal notes,
 * so it has no posting limit.
 */
export class PrivateRoom extends Room {
  readonly type = 'private';
  readonly postingPolicy = new NoPostingLimit();
  private readonly members: Set<string>;

  constructor(
    id: string,
    name: RoomName,
    readonly ownerId: string,
    memberIds: Iterable<string> = [],
  ) {
    super(id, name);
    this.members = new Set([ownerId, ...memberIds]);
  }

  canEnter(userId: string): boolean {
    return this.members.has(userId);
  }

  canAddMembers(userId: string): boolean {
    return userId === this.ownerId;
  }

  checkCanAddMembers(userId: string): void {
    if (!this.canAddMembers(userId)) {
      throw new ForbiddenError('Only the creator of this room can add members.');
    }
  }

  addMember(requesterId: string, memberId: string): void {
    this.checkCanAddMembers(requesterId);
    if (this.members.has(memberId)) {
      throw new ConflictError('This user is already a member of the room.');
    }
    this.members.add(memberId);
  }

  get memberIds(): readonly string[] {
    return [...this.members];
  }
}
