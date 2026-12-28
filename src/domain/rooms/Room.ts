import type { PostingPolicy } from '../messages/postingPolicies.js';
import type { RoomName } from './RoomName.js';

export type RoomType = 'public' | 'private';

/**
 * A place for messages. Each kind of room decides for itself who may enter it, who
 * may add members and how often one may post, so the rest of the code never checks
 * which kind it has.
 */
export abstract class Room {
  abstract readonly type: RoomType;
  abstract readonly postingPolicy: PostingPolicy;
  /** The user who created the room, and so may add members. The public room has none. */
  abstract readonly ownerId: string | null;

  constructor(
    readonly id: string,
    readonly name: RoomName,
  ) {}

  abstract canEnter(userId: string): boolean;

  abstract canAddMembers(userId: string): boolean;

  /** Throws ForbiddenError, saying why, when `userId` may not add members. */
  abstract checkCanAddMembers(userId: string): void;

  /**
   * Lets `memberId` in. Throws ForbiddenError when `requesterId` may not add members,
   * and ConflictError when `memberId` is already a member.
   */
  abstract addMember(requesterId: string, memberId: string): void;

  /** The users the room lets in by name. A room open to everyone lists nobody. */
  abstract get memberIds(): readonly string[];
}
