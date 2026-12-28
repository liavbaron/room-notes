import type { MessageRepository } from './MessageRepository.js';
import type { RoomRepository } from './RoomRepository.js';
import type { SessionRepository } from './SessionRepository.js';
import type { UserRepository } from './UserRepository.js';

/** Where the application keeps its data: the repositories of one database. */
export interface Storage {
  users: UserRepository;
  sessions: SessionRepository;
  rooms: RoomRepository;
  messages: MessageRepository;
  close(): Promise<void>;
}
