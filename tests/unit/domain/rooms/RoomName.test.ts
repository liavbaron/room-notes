import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../../src/domain/errors/errors.js';
import { RoomName } from '../../../../src/domain/rooms/RoomName.js';

describe('RoomName', () => {
  it.each([
    ['English', 'Study group'],
    ['Hebrew', 'קבוצת לימוד'],
    ['mixed Hebrew and English', 'פרויקט React 2026'],
    ['one character', 'א'],
    ['50 characters', 'ש'.repeat(50)],
    ['a direction mark between Hebrew and English', 'שלב 3\u200F - React'],
    ['an emoji made of several characters', 'Family 👨‍👩‍👧'],
  ])('keeps a name in %s exactly as written', (_reason, name) => {
    expect(RoomName.from(name).value).toBe(name);
  });

  it('removes spaces around the name', () => {
    expect(RoomName.from('  My notes  ').value).toBe('My notes');
  });

  it.each([
    ['empty', ''],
    ['only spaces', '   '],
    ['longer than 50 characters', 'a'.repeat(51)],
  ])('refuses a name that is %s', (_reason, name) => {
    expect(() => RoomName.from(name)).toThrow(
      new ValidationError('A room name must be 1 to 50 characters long.'),
    );
  });

  it.each([
    ['only invisible characters', '\u200B\u200F'],
    ['a line break', 'My\nnotes'],
    ['a null character', 'My\u0000notes'],
  ])('refuses a name with %s', (_reason, name) => {
    expect(() => RoomName.from(name)).toThrow(
      new ValidationError('A room name must be one line of visible text.'),
    );
  });
});
