import type { Storage } from '../../src/application/ports/Storage.js';
import { describeMessageRepository } from './messageRepository.contract.js';
import { describeRoomRepository } from './roomRepository.contract.js';
import { describeSessionRepository } from './sessionRepository.contract.js';
import { describeUserRepository } from './userRepository.contract.js';

/**
 * Runs every shared suite on one kind of storage, so each kind is held to the same
 * behaviour, and replacing the database cannot change how the application works.
 */
export function describeStorage(name: string, emptyStorage: () => Promise<Storage>): void {
  describeUserRepository(name, async () => (await emptyStorage()).users);
  describeSessionRepository(name, async () => (await emptyStorage()).sessions);
  describeRoomRepository(name, async () => (await emptyStorage()).rooms);
  describeMessageRepository(name, async () => (await emptyStorage()).messages);
}
