import { requireLength } from '../shared/requireLength.js';

const PASSWORD_LENGTH = { min: 8, max: 128 };

/** Checks a password that is being chosen. Logging in does not check it, so a change of rules never locks anyone out. */
export function checkNewPassword(password: string): void {
  requireLength(password, PASSWORD_LENGTH, 'A password');
}
