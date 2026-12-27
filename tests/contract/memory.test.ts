import { InMemoryMessageRepository } from '../../src/infrastructure/memory/InMemoryMessageRepository.js';
import { InMemoryRoomRepository } from '../../src/infrastructure/memory/InMemoryRoomRepository.js';
import { InMemorySessionRepository } from '../../src/infrastructure/memory/InMemorySessionRepository.js';
import { InMemoryUserRepository } from '../../src/infrastructure/memory/InMemoryUserRepository.js';
import { describeMessageRepository } from './messageRepository.contract.js';
import { describeRoomRepository } from './roomRepository.contract.js';
import { describeSessionRepository } from './sessionRepository.contract.js';
import { describeUserRepository } from './userRepository.contract.js';

describeUserRepository('in-memory', async () => new InMemoryUserRepository());
describeSessionRepository('in-memory', async () => new InMemorySessionRepository());
describeRoomRepository('in-memory', async () => new InMemoryRoomRepository());
describeMessageRepository('in-memory', async () => new InMemoryMessageRepository());
