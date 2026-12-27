import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../../src/domain/errors/errors.js';
import { MessageText } from '../../../../src/domain/messages/MessageText.js';

describe('MessageText', () => {
  it.each([
    ['English', 'Hello everyone'],
    ['Hebrew', 'שלום לכולם'],
    ['mixed Hebrew and English', 'מחר יש בחינה ב-React, בהצלחה!'],
    ['Hebrew with vowel marks', 'שָׁלוֹם'],
    ['several lines', 'line one\nline two\r\nline three'],
    ['spaces around it', '  indented  '],
    ['emoji', 'Good luck 👍🎉'],
    ['2000 characters', 'א'.repeat(2000)],
  ])('keeps a message in %s exactly as written', (_reason, text) => {
    expect(MessageText.from(text).value).toBe(text);
  });

  it.each([
    ['empty', ''],
    ['longer than 2000 characters', 'a'.repeat(2001)],
  ])('refuses a message that is %s', (_reason, text) => {
    expect(() => MessageText.from(text)).toThrow(
      new ValidationError('A message must be 1 to 2000 characters long.'),
    );
  });

  it.each([
    ['only spaces', '   '],
    ['only line breaks', '\n\n'],
    ['only invisible characters', '\u200B'],
    ['only a letter that is drawn blank', '\u3164'],
    ['only an accent mark', '\u0301'],
  ])('refuses a message with %s', (_reason, text) => {
    expect(() => MessageText.from(text)).toThrow(
      new ValidationError('A message must contain visible text.'),
    );
  });

  it.each([
    ['a null character', 'a\u0000b'],
    ['a direction override that reverses the text', 'click moc.\u202Eelgoog'],
    ['half of a character', 'a\uD800b'],
  ])('refuses a message with %s', (_reason, text) => {
    expect(() => MessageText.from(text)).toThrow(
      new ValidationError('A message must not contain control characters.'),
    );
  });
});
