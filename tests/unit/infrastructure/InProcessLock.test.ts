import { setTimeout as delay } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { InProcessLock } from '../../../src/infrastructure/system/InProcessLock.js';

describe('InProcessLock', () => {
  it('runs the tasks of one key one at a time, in the order they arrived', async () => {
    const lock = new InProcessLock();
    const events: string[] = [];
    const task = (name: string, ms: number) => async () => {
      events.push(`${name} starts`);
      await delay(ms);
      events.push(`${name} ends`);
      return name;
    };

    const results = await Promise.all([
      lock.run('room', task('first', 20)),
      lock.run('room', task('second', 1)),
    ]);

    expect(results).toEqual(['first', 'second']);
    expect(events).toEqual(['first starts', 'first ends', 'second starts', 'second ends']);
  });

  it('runs the tasks of different keys at the same time', async () => {
    const lock = new InProcessLock();
    const events: string[] = [];

    await Promise.all([
      lock.run('room-1', async () => {
        events.push('one starts');
        await delay(20);
        events.push('one ends');
      }),
      lock.run('room-2', async () => {
        events.push('two starts');
      }),
    ]);

    expect(events).toEqual(['one starts', 'two starts', 'one ends']);
  });

  it('passes on a failure, and still runs the next task', async () => {
    const lock = new InProcessLock();

    const failing = lock.run('room', async () => {
      throw new Error('broken');
    });
    const next = lock.run('room', async () => 'still runs');

    await expect(failing).rejects.toThrow('broken');
    await expect(next).resolves.toBe('still runs');
  });
});
