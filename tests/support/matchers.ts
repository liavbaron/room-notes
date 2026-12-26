import { expect } from 'vitest';

/** Matches any id: a test cannot know which one the server chose. */
export const anyId: unknown = expect.any(String);
