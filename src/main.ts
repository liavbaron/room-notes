import { AuthService } from './application/services/AuthService.js';
import { UserService } from './application/services/UserService.js';
import { loadConfig } from './config/loadConfig.js';
import { ConsoleLogger } from './infrastructure/logging/ConsoleLogger.js';
import { InMemorySessionRepository } from './infrastructure/memory/InMemorySessionRepository.js';
import { InMemoryUserRepository } from './infrastructure/memory/InMemoryUserRepository.js';
import { RandomTokenGenerator } from './infrastructure/security/RandomTokenGenerator.js';
import { ScryptPasswordHasher } from './infrastructure/security/ScryptPasswordHasher.js';
import { SystemClock } from './infrastructure/system/SystemClock.js';
import { UuidGenerator } from './infrastructure/system/UuidGenerator.js';
import { createApp } from './presentation/http/createApp.js';

/** The composition root: the only place that chooses concrete implementations. */
function main(): void {
  const logger = new ConsoleLogger();
  const { port } = loadConfig(process.env);

  const users = new InMemoryUserRepository();
  const hasher = new ScryptPasswordHasher();
  const userService = new UserService({ users, hasher, ids: new UuidGenerator() });
  const authService = new AuthService({
    users,
    sessions: new InMemorySessionRepository(),
    hasher,
    tokens: new RandomTokenGenerator(),
    clock: new SystemClock(),
  });

  const server = createApp({ logger, userService, authService }).listen(port, (error) => {
    if (error) {
      logger.error(`Could not listen on port ${port}`, error);
      process.exitCode = 1;
      return;
    }
    logger.info(`Room Notes is running at http://localhost:${port}`);
  });

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      logger.info('Shutting down');
      server.close();
    });
  }
}

main();
