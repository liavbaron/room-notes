import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../../src/domain/errors/errors.js';
import {
  hasControlCharacter,
  hasVisibleCharacter,
  requireLength,
} from '../../../../src/domain/shared/text.js';

describe('text rules', () => {
  describe('requireLength', () => {
    const limits = { min: 2, max: 4 };

    it.each(['ab', 'abcd', 'שלום'])('accepts "%s"', (text) => {
      expect(() => requireLength(text, limits, 'A name')).not.toThrow();
    });

    it.each(['a', 'abcde'])('refuses "%s" and names the rule', (text) => {
      expect(() => requireLength(text, limits, 'A name')).toThrow(
        new ValidationError('A name must be 2 to 4 characters long.'),
      );
    });

    it('counts an emoji as one character', () => {
      expect(() => requireLength('😀😀', limits, 'A name')).not.toThrow();
    });
  });

  describe('hasVisibleCharacter', () => {
    it.each(['a', 'א', 'שָׁלוֹם', '😀', '  x  ', '\u200Bx'])('finds one in %j', (text) => {
      expect(hasVisibleCharacter(text)).toBe(true);
    });

    it.each([
      ['empty', ''],
      ['spaces', '   '],
      ['a line break and a tab', '\n\t'],
      ['a zero-width space', '\u200B'],
      ['direction marks', '\u200F\u200E'],
      ['Hangul fillers', '\u3164\u115F\u1160\uFFA0'],
      ['a braille blank', '\u2800'],
      ['lone accent and vowel marks', '\u0301\u05B8'],
    ])('finds none in %s', (_reason, text) => {
      expect(hasVisibleCharacter(text)).toBe(false);
    });
  });

  describe('hasControlCharacter', () => {
    it.each(['a\u0000b', 'a\u0007b', 'a\nb', 'a\tb'])('finds one in %j', (text) => {
      expect(hasControlCharacter(text)).toBe(true);
    });

    it('ignores line breaks and tabs when they are allowed', () => {
      const lines = 'line one\r\nline two\tend';

      expect(hasControlCharacter(lines, { allowLineBreaks: true })).toBe(false);
      expect(hasControlCharacter('a\u0000b', { allowLineBreaks: true })).toBe(true);
    });

    it('finds none in plain or Hebrew text, or in the direction marks', () => {
      expect(hasControlCharacter('שלום world \u200F\u200E')).toBe(false);
    });

    it.each([
      ['a direction override', 'moc.\u202Eelgoog'],
      ['a direction embedding', 'a\u202Ab'],
      ['a direction isolate', 'a\u2066b'],
      ['half of a character', 'a\uD800b'],
    ])('treats %s as a control character, line breaks allowed or not', (_reason, text) => {
      expect(hasControlCharacter(text)).toBe(true);
      expect(hasControlCharacter(text, { allowLineBreaks: true })).toBe(true);
    });
  });
});
