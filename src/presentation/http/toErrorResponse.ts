import { AppError, type ErrorKind } from '../../domain/errors/AppError.js';

export interface ErrorResponse {
  status: number;
  code: string;
  message: string;
}

/** Typed as a full record, so a new kind of error does not compile until it has a status. */
const STATUS_BY_KIND: Record<ErrorKind, number> = {
  validation: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
};

const UNEXPECTED_ERROR: ErrorResponse = {
  status: 500,
  code: 'internal',
  message: 'Something went wrong. Please try again later.',
};

export function toErrorResponse(error: unknown): ErrorResponse {
  if (error instanceof AppError) {
    return { status: STATUS_BY_KIND[error.kind], code: error.kind, message: error.message };
  }
  if (isUnreadableRequest(error)) {
    return {
      status: error.status,
      code: 'bad_request',
      message: 'The request could not be read.',
    };
  }
  return UNEXPECTED_ERROR;
}

/** Express reports a request it cannot parse as an error that carries a 4xx status. */
function isUnreadableRequest(error: unknown): error is Error & { status: number } {
  return (
    error instanceof Error &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status >= 400 &&
    error.status < 500
  );
}
