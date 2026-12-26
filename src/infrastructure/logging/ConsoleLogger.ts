import type { Logger } from '../../application/ports/Logger.js';

export class ConsoleLogger implements Logger {
  info(message: string): void {
    console.log(`${new Date().toISOString()} INFO  ${message}`);
  }

  error(message: string, error: unknown): void {
    console.error(`${new Date().toISOString()} ERROR ${message}`, error);
  }
}
