export interface Config {
  port: number;
  /** The PostgreSQL address. Without one, the data is kept in memory. */
  databaseUrl: string | undefined;
}

const DEFAULT_PORT = 3000;
const HIGHEST_PORT = 65_535;
const DATABASE_PROTOCOLS = ['postgres:', 'postgresql:'];

/** Reads the settings once at startup, so that a wrong one stops the server immediately. */
export function loadConfig(environment: NodeJS.ProcessEnv): Config {
  return {
    port: readPort(environment.PORT),
    databaseUrl: readDatabaseUrl(environment.DATABASE_URL),
  };
}

function readPort(value: string | undefined): number {
  if (value === undefined) {
    return DEFAULT_PORT;
  }
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > HIGHEST_PORT) {
    throw new Error(`PORT must be a whole number from 1 to ${HIGHEST_PORT}, but it is "${value}"`);
  }
  return port;
}

/** An empty value counts as none, as in a .env file whose line was left blank. */
function readDatabaseUrl(value: string | undefined): string | undefined {
  const address = value?.trim();
  if (!address) {
    return undefined;
  }
  // The value is not repeated in the message: it may hold a password.
  if (!DATABASE_PROTOCOLS.includes(URL.parse(address)?.protocol ?? '')) {
    throw new Error(
      'DATABASE_URL must be an address such as postgres://user:password@host/database',
    );
  }
  return address;
}
