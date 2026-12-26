import type { RequestHandler } from 'express';
import { NotFoundError } from '../../../domain/errors/errors.js';

export const unknownRoute: RequestHandler = (request) => {
  throw new NotFoundError(`Cannot find ${request.method} ${request.path}`);
};
