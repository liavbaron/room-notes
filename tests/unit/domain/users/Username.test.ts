import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../../src/domain/errors/errors.js';
import { Username } from '../../../../src/domain/users/Username.js';

describe('Username', () => {
  it.each(['liav', 'Liav_Bar_On', 'user_42', 'abc', 'a'.repeat(30)])('accepts "%s"', (value) => {
    expect(Username.from(value).value).toBe(value);
  });

  it.each([
    ['too short', 'ab'],
    ['too long', 'a'.repeat(31)],
    ['empty', ''],
    ['a space', 'liav bar'],
    ['a hyphen', 'liav-bar'],
    ['Hebrew letters', 'ליאב'],
    ['an accented letter', 'josé'],
    ['an emoji', 'liav😀'],
    ['an @ sign', 'liav@mail'],
  ])('refuses a username with %s', (_reason, value) => {
    expect(() => Username.from(value)).toThrow(ValidationError);
  });

  it('explains the rule when it refuses a username', () => {
    expect(() => Username.from('no way')).toThrow(
      'A username must be 3 to 30 characters long, using only English letters, digits and underscores.',
    );
  });

  it('treats usernames that differ only in letter case as the same', () => {
    expect(Username.from('Liav').equals(Username.from('liav'))).toBe(true);
    expect(Username.from('Liav').key).toBe(Username.from('LIAV').key);
  });

  it('keeps the letter case the user chose', () => {
    expect(Username.from('Liav').value).toBe('Liav');
  });

  it('tells different usernames apart', () => {
    expect(Username.from('liav').equals(Username.from('dana'))).toBe(false);
  });
});
