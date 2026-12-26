import { ConflictError } from '../errors/errors.js';

export class UsernameTakenError extends ConflictError {
  constructor() {
    super('This username is already taken.');
  }
}
