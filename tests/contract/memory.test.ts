import { InMemorySessionRepository } from '../../src/infrastructure/memory/InMemorySessionRepository.js';
import { InMemoryUserRepository } from '../../src/infrastructure/memory/InMemoryUserRepository.js';
import { describeSessionRepository } from './sessionRepository.contract.js';
import { describeUserRepository } from './userRepository.contract.js';

describeUserRepository('in-memory', () => Promise.resolve(new InMemoryUserRepository()));
describeSessionRepository('in-memory', () => Promise.resolve(new InMemorySessionRepository()));
