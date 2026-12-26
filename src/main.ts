import { loadConfig } from './config/loadConfig.js';
import { ConsoleLogger } from './infrastructure/logging/ConsoleLogger.js';
import { createApp } from './presentation/http/createApp.js';

/** The composition root: the only place that chooses concrete implementations. */
function main(): void {
  const logger = new ConsoleLogger();
  const { port } = loadConfig(process.env);

  const server = createApp({ logger }).listen(port, (error) => {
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
