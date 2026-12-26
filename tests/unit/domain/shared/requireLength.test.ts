import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../../src/domain/errors/errors.js';
import { requireLength } from '../../../../src/domain/shared/requireLength.js';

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
