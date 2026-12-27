import { ValidationError } from '../errors/errors.js';
import { hasControlCharacter, hasVisibleCharacter, requireLength } from '../shared/text.js';

const ROOM_NAME_LENGTH = { min: 1, max: 50 };

/** A room's name, in any language, kept exactly as written apart from the spaces around it. */
export class RoomName {
  private constructor(readonly value: string) {}

  static from(value: string): RoomName {
    const name = value.trim();
    requireLength(name, ROOM_NAME_LENGTH, 'A room name');
    if (hasControlCharacter(name) || !hasVisibleCharacter(name)) {
      throw new ValidationError('A room name must be one line of visible text.');
    }
    return new RoomName(name);
  }
}
