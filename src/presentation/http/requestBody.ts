import type { Request } from 'express';
import { ValidationError } from '../../domain/errors/errors.js';

/** Reads a text field from the JSON body, which the client may have sent in any shape. */
export function requireText(request: Request, field: string): string {
  const body: unknown = request.body;
  const value: unknown =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)[field]
      : undefined;
  if (typeof value !== 'string') {
    throw new ValidationError(`The field "${field}" is required and must be text.`);
  }
  return value;
}
