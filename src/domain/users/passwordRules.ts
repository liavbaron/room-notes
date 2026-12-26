import { ValidationError } from '../errors/errors.js';

const MIN_LENGTH = 8;
const MAX_LENGTH = 128;

/** Checks a password that is being chosen. Logging in does not check it, so a change of rules never locks anyone out. */
export function checkNewPassword(password: string): void {
  const length = [...password].length;
  if (length < MIN_LENGTH || length > MAX_LENGTH) {
    throw new ValidationError(`A password must be ${MIN_LENGTH} to ${MAX_LENGTH} characters long.`);
  }
}
