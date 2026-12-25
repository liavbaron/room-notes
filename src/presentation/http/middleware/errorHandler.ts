import type { ErrorRequestHandler } from 'express';
import type { Logger } from '../../../application/ports/Logger.js';
import { toErrorResponse } from '../toErrorResponse.js';

/** The single place where a failure of any kind becomes an HTTP response. */
export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, request, response, next) => {
    const { status, code, message } = toErrorResponse(error);

    if (status >= 500) {
      logger.error(`${request.method} ${request.path} failed`, error);
    }
    if (response.headersSent) {
      next(error);
      return;
    }
    response.status(status).json({ error: { code, message } });
  };
}
