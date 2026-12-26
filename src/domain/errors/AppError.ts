export type ErrorKind =
  'validation' | 'unauthorized' | 'forbidden' | 'not_found' | 'conflict' | 'rate_limited';

/**
 * The base of every failure the application expects. Its message is safe to show
 * to the user. It knows nothing about HTTP: translating a kind into a status code
 * is the job of the presentation layer.
 */
export abstract class AppError extends Error {
  abstract readonly kind: ErrorKind;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
