import { once } from 'node:events';
import { promisify } from 'node:util';
import type { Logger } from './application/ports/Logger.js';
import { loadConfig } from './config/loadConfig.js';
import { createApplication } from './createApplication.js';
import { ConsoleLogger } from './infrastructure/logging/ConsoleLogger.js';
import { SystemClock } from './infrastructure/system/SystemClock.js';
import { openStorage } from './openStorage.js';

/** Runs the server until the process is asked to end, then stops it cleanly. */
async function main(logger: Logger): Promise<void> {
  const { port, databaseUrl } = loadConfig(process.env);
  const storage = await openStorage(databaseUrl, logger);
  try {
    const app = await createApplication({ logger, clock: new SystemClock(), storage });
    const server = app.listen(port);
    await once(server, 'listening');
    logger.info(`Room Notes is running at http://localhost:${port}`);

    // Waits for whichever signal comes first, then stops listening to both, so that
    // a second signal ends the process at once.
    const signals = new AbortController();
    await Promise.race(
      (['SIGINT', 'SIGTERM'] as const).map((name) =>
        once(process, name, { signal: signals.signal }),
      ),
    );
    signals.abort();
    logger.info('Shutting down');
    // Requests already in progress finish before the database connections close.
    await promisify(server.close.bind(server))();
  } finally {
    await storage.close();
  }
}

const logger = new ConsoleLogger();
try {
  await main(logger);
} catch (error) {
  logger.error('Room Notes stopped because of an error', error);
  process.exitCode = 1;
}
