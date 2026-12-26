import { ValidationError } from '../../domain/errors/errors.js';

/** Reads a text field from a JSON body that the client may have sent in any shape. */
export function requireText(body: unknown, field: string): string {
  const value: unknown =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)[field]
      : undefined;
  if (typeof value !== 'string') {
    throw new ValidationError(`The field "${field}" is required and must be text.`);
  }
  return value;
}
