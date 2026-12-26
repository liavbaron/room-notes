import { NotFoundError } from '../errors/errors.js';

/** Also thrown for a room that exists but that the user may not enter, so its existence stays hidden. */
export class RoomNotFoundError extends NotFoundError {
  constructor() {
    super('Room not found.');
  }
}
