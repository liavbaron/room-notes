import { AppError } from './AppError.js';

/** The input breaks a rule, for example a message with no text. */
export class ValidationError extends AppError {
  readonly kind = 'validation';
}

/** The user is not logged in, or the login details are wrong. */
export class UnauthorizedError extends AppError {
  readonly kind = 'unauthorized';
}

/** The user is logged in, but may not perform this action. */
export class ForbiddenError extends AppError {
  readonly kind = 'forbidden';
}

/** The requested item does not exist, or the user may not know that it does. */
export class NotFoundError extends AppError {
  readonly kind = 'not_found';
}

/** The action clashes with existing data, for example a taken username. */
export class ConflictError extends AppError {
  readonly kind = 'conflict';
}

/** The user performed the action too many times in a short period. */
export class RateLimitError extends AppError {
  readonly kind = 'rate_limited';
}
