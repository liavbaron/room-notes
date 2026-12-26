/** A login. Whoever holds its secret token acts as its user until it expires. */
export class Session {
  constructor(
    readonly token: string,
    readonly userId: string,
    readonly expiresAt: Date,
  ) {}

  static start(token: string, userId: string, now: Date, lifetimeMs: number): Session {
    return new Session(token, userId, new Date(now.getTime() + lifetimeMs));
  }

  isExpiredAt(moment: Date): boolean {
    return moment.getTime() >= this.expiresAt.getTime();
  }
}
