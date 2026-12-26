import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../../src/domain/errors/errors.js';
import { checkNewPassword } from '../../../../src/domain/users/passwordRules.js';

describe('checkNewPassword', () => {
  it.each([
    ['the shortest allowed', '12345678'],
    ['the longest allowed', 'a'.repeat(128)],
    ['spaces and symbols', 'correct horse !@#$'],
    ['Hebrew letters', 'סיסמה ארוכה מאוד'],
  ])('accepts a password with %s', (_reason, password) => {
    expect(() => checkNewPassword(password)).not.toThrow();
  });

  it.each([
    ['too short', '1234567'],
    ['too long', 'a'.repeat(129)],
    ['empty', ''],
  ])('refuses a password that is %s', (_reason, password) => {
    expect(() => checkNewPassword(password)).toThrow(ValidationError);
  });

  it('explains the rule when it refuses a password', () => {
    expect(() => checkNewPassword('short')).toThrow('A password must be 8 to 128 characters long.');
  });
});
