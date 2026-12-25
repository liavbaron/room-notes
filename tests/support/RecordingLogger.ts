import type { Logger } from '../../src/application/ports/Logger.js';

/** Keeps the logged errors in memory, so that a test can check what was reported. */
export class RecordingLogger implements Logger {
  readonly errors: unknown[] = [];

  info(): void {}

  error(_message: string, error: unknown): void {
    this.errors.push(error);
  }
}
