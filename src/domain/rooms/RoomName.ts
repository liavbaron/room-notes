import { ValidationError } from '../errors/errors.js';
import { requireLength } from '../shared/requireLength.js';

const ROOM_NAME_LENGTH = { min: 1, max: 50 };
/** Such as a line break, a tab or a null character. */
const CONTROL_CHARACTER = /\p{Cc}/u;
/** Anything but spaces and invisible marks such as a zero-width space or a direction mark. */
const VISIBLE_CHARACTER = /[^\p{White_Space}\p{Cf}]/u;

/** A room's name, in any language, kept exactly as written apart from the spaces around it. */
export class RoomName {
  private constructor(readonly value: string) {}

  static from(value: string): RoomName {
    const name = value.trim();
    requireLength(name, ROOM_NAME_LENGTH, 'A room name');
    if (CONTROL_CHARACTER.test(name) || !VISIBLE_CHARACTER.test(name)) {
      throw new ValidationError('A room name must be one line of visible text.');
    }
    return new RoomName(name);
  }
}
