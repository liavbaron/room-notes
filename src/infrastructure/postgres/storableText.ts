/**
 * PostgreSQL text cannot hold the null character, and refuses a query that sends
 * one. An id with it, such as one typed into a URL as %00, was never stored, so
 * the repositories answer "not found" without asking, as memory does.
 */
export function couldBeStored(text: string): boolean {
  return !text.includes('\0');
}
