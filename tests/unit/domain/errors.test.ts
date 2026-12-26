import { describe, expect, it } from 'vitest';
import { AppError } from '../../../src/domain/errors/AppError.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../../../src/domain/errors/errors.js';

describe('application errors', () => {
  it.each([
    [ValidationError, 'validation'],
    [UnauthorizedError, 'unauthorized'],
    [ForbiddenError, 'forbidden'],
    [NotFoundError, 'not_found'],
    [ConflictError, 'conflict'],
    [RateLimitError, 'rate_limited'],
  ])('%o is an AppError of its own kind', (ErrorType, expectedKind) => {
    const error = new ErrorType('Something is wrong');

    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
    expect(error.kind).toBe(expectedKind);
    expect(error.name).toBe(ErrorType.name);
    expect(error.message).toBe('Something is wrong');
  });
});
