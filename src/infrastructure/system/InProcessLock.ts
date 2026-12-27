import type { Lock } from '../../application/ports/Lock.js';

/** Queues the tasks of each key inside this one process, which is all the server runs. */
export class InProcessLock implements Lock {
  private readonly queues = new Map<string, Promise<unknown>>();

  async run<T>(key: string, task: () => Promise<T>): Promise<T> {
    // Queuing is the one job await cannot do alone: each task is chained to start
    // when the previous one for the same key settles, whether it succeeded or failed.
    const previous = this.queues.get(key) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(task);
    this.queues.set(key, current);
    try {
      return await current;
    } finally {
      if (this.queues.get(key) === current) {
        this.queues.delete(key);
      }
    }
  }
}
