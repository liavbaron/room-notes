import type { Clock } from '../../src/application/ports/Clock.js';

/** A clock that stands still until a test moves it, so no test has to wait. */
export class FakeClock implements Clock {
  private current: Date;

  constructor(start = new Date('2026-01-01T10:00:00Z')) {
    this.current = start;
  }

  now(): Date {
    return new Date(this.current);
  }

  advance(milliseconds: number): void {
    this.current = new Date(this.current.getTime() + milliseconds);
  }
}
