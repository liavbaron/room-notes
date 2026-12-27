import { ValidationError } from '../errors/errors.js';

export interface LengthLimits {
  min: number;
  max: number;
}

/**
 * Anything that shows on screen: not a space, not an invisible mark such as a
 * zero-width space or a direction mark, not an accent or vowel mark on its own,
 * and not one of the letters that are drawn blank (Hangul fillers, braille blank).
 */
const VISIBLE_CHARACTER = /[^\p{White_Space}\p{Cf}\p{M}\u115F\u1160\u3164\uFFA0\u2800]/u;
/**
 * Always refused, line breaks allowed or not: half of a character (a lone UTF-16
 * surrogate), which a database cannot store as written, and the direction overrides,
 * embeddings and isolates, which can make text show reversed. The plain direction
 * marks stay allowed.
 */
const BROKEN_OR_REORDERING = String.raw`\p{Cs}\u202A-\u202E\u2066-\u2069`;
/** Such as a null character, a bell, a line break or a tab. */
const CONTROL_CHARACTER = new RegExp(String.raw`[\p{Cc}${BROKEN_OR_REORDERING}]`, 'u');
const CONTROL_CHARACTER_EXCEPT_LINE_BREAKS = new RegExp(
  String.raw`[^\P{Cc}\n\r\t]|[${BROKEN_OR_REORDERING}]`,
  'u',
);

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

export function hasVisibleCharacter(text: string): boolean {
  return VISIBLE_CHARACTER.test(text);
}

/** Line breaks and tabs count as control characters unless `allowLineBreaks` is set. */
export function hasControlCharacter(text: string, { allowLineBreaks = false } = {}): boolean {
  return (allowLineBreaks ? CONTROL_CHARACTER_EXCEPT_LINE_BREAKS : CONTROL_CHARACTER).test(text);
}
