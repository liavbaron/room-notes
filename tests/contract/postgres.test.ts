import { useTestDatabase } from '../support/postgres.js';
import { describeStorage } from './describeStorage.js';

describeStorage('PostgreSQL', useTestDatabase().emptyStorage);
