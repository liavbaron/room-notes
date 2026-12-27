import { NotFoundError } from '../errors/errors.js';

/** Also thrown for a deleted message, which no longer exists for anyone. */
export class MessageNotFoundError extends NotFoundError {
  constructor() {
    super('Message not found.');
  }
}
