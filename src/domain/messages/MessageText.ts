import { ValidationError } from '../errors/errors.js';
import { hasControlCharacter, hasVisibleCharacter, requireLength } from '../shared/text.js';

const MESSAGE_LENGTH = { min: 1, max: 2000 };

/**
 * The text of a message, in any language and over several lines. It is kept
 * exactly as written, spaces included, so Hebrew and mixed text come back unchanged.
 */
export class MessageText {
  private constructor(readonly value: string) {}

  static from(value: string): MessageText {
    requireLength(value, MESSAGE_LENGTH, 'A message');
    if (!hasVisibleCharacter(value)) {
      throw new ValidationError('A message must contain visible text.');
    }
    if (hasControlCharacter(value, { allowLineBreaks: true })) {
      throw new ValidationError('A message must not contain control characters.');
    }
    return new MessageText(value);
  }
}
