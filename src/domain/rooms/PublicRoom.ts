import { ForbiddenError } from '../errors/errors.js';
import { SpamLimit } from '../messages/postingPolicies.js';
import { Room } from './Room.js';
import { RoomName } from './RoomName.js';

/** The one room that every registered user may enter, and so the one that needs a spam limit. */
export class PublicRoom extends Room {
  static readonly ID = 'public';
  readonly type = 'public';
  readonly postingPolicy = new SpamLimit();
  readonly ownerId = null;

  constructor() {
    super(PublicRoom.ID, RoomName.from('Public room'));
  }

  canEnter(): boolean {
    return true;
  }

  canAddMembers(): boolean {
    return false;
  }

  checkCanAddMembers(): void {
    throw new ForbiddenError(
      'The public room is open to everyone, so members cannot be added to it.',
    );
  }

  addMember(): void {
    this.checkCanAddMembers();
  }

  get memberIds(): readonly string[] {
    return [];
  }
}
