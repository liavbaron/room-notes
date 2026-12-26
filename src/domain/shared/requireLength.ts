import { ValidationError } from '../errors/errors.js';

export interface LengthLimits {
  min: number;
  max: number;
}

/**
 * Refuses text outside the limits. It counts Unicode code points, not UTF-16 units,
 * so 😀 counts as one. An emoji built from several, such as 👨‍👩‍👧, and a letter with
 * vowel marks count each part: that keeps the stored size bounded. `subject` starts
 * the error message, for example "A password".
 */
export function requireLength(text: string, { min, max }: LengthLimits, subject: string): void {
  const length = [...text].length;
  if (length < min || length > max) {
    throw new ValidationError(`${subject} must be ${min} to ${max} characters long.`);
  }
}
