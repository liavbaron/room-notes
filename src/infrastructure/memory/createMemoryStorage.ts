import type { Storage } from '../../application/ports/Storage.js';
import { InMemoryMessageRepository } from './InMemoryMessageRepository.js';
import { InMemoryRoomRepository } from './InMemoryRoomRepository.js';
import { InMemorySessionRepository } from './InMemorySessionRepository.js';
import { InMemoryUserRepository } from './InMemoryUserRepository.js';

/** Storage with nothing to install: everything is gone when the server stops. */
export function createMemoryStorage(): Storage {
  return {
    users: new InMemoryUserRepository(),
    sessions: new InMemorySessionRepository(),
    rooms: new InMemoryRoomRepository(),
    messages: new InMemoryMessageRepository(),
    close: async () => undefined,
  };
}
