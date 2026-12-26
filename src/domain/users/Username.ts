import { ValidationError } from '../errors/errors.js';

const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/;

/**
 * A valid username. It keeps the letter case the user chose, but two usernames
 * that differ only in case are the same user, so "Liav" cannot pretend to be "liav".
 */
export class Username {
  private constructor(readonly value: string) {}

  static from(value: string): Username {
    if (!Username.isValid(value)) {
      throw new ValidationError(
        'A username must be 3 to 30 characters long, using only English letters, digits and underscores.',
      );
    }
    return new Username(value);
  }

  static isValid(value: string): boolean {
    return USERNAME_PATTERN.test(value);
  }

  /** The form used to compare and look up usernames. */
  get key(): string {
    return this.value.toLowerCase();
  }

  equals(other: Username): boolean {
    return this.key === other.key;
  }
}
