export interface Config {
  port: number;
}

const DEFAULT_PORT = 3000;
const HIGHEST_PORT = 65_535;

/** Reads the settings once at startup, so that a wrong one stops the server immediately. */
export function loadConfig(environment: NodeJS.ProcessEnv): Config {
  return { port: readPort(environment.PORT) };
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
