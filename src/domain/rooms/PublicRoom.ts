import { ForbiddenError } from '../errors/errors.js';
import { Room } from './Room.js';
import { RoomName } from './RoomName.js';

/** The one room that every registered user may enter. */
export class PublicRoom extends Room {
  static readonly ID = 'public';
  readonly type = 'public';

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
