/** The current time, behind an interface so that tests can move it forward instantly. */
export interface Clock {
  now(): Date;
}
