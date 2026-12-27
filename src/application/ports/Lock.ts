/** Runs tasks that share a key one at a time, such as two posts to the same room. */
export interface Lock {
  run<T>(key: string, task: () => Promise<T>): Promise<T>;
}
