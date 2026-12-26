import { loadConfig } from './config/loadConfig.js';
import { createApplication } from './createApplication.js';
import { ConsoleLogger } from './infrastructure/logging/ConsoleLogger.js';
import { SystemClock } from './infrastructure/system/SystemClock.js';

/** Starts the server, and stops it cleanly when the process is asked to end. */
async function main(): Promise<void> {
  const logger = new ConsoleLogger();
  const { port } = loadConfig(process.env);
  const app = await createApplication({ logger, clock: new SystemClock() });

  const server = app.listen(port, (error) => {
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

await main();
