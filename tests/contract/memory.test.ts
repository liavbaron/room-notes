import { createMemoryStorage } from '../../src/infrastructure/memory/createMemoryStorage.js';
import { describeStorage } from './describeStorage.js';

describeStorage('in-memory', async () => createMemoryStorage());
