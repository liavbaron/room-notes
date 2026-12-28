import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/config/loadConfig.js';

describe('loadConfig', () => {
  it('uses port 3000 when none is given', () => {
    expect(loadConfig({}).port).toBe(3000);
  });

  it('reads the port from the environment', () => {
    expect(loadConfig({ PORT: '8080' }).port).toBe(8080);
  });

  it.each(['abc', '0', '-1', '65536', '80.5', '', ' '])('refuses the port "%s"', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(/PORT/);
  });

  it.each([undefined, '', '  '])('keeps the data in memory when DATABASE_URL is %j', (url) => {
    expect(loadConfig({ DATABASE_URL: url }).databaseUrl).toBeUndefined();
  });

  it.each(['postgres://user:secret@localhost:5432/notes', 'postgresql://localhost/notes'])(
    'reads the PostgreSQL address %s',
    (url) => {
      expect(loadConfig({ DATABASE_URL: url }).databaseUrl).toBe(url);
    },
  );

  it('leaves out spaces around the address', () => {
    expect(loadConfig({ DATABASE_URL: ' postgres://localhost/notes ' }).databaseUrl).toBe(
      'postgres://localhost/notes',
    );
  });

  it.each(['localhost:5432', 'mysql://user:secret@localhost/notes', 'not an address'])(
    'refuses the DATABASE_URL "%s", without repeating it',
    (url) => {
      expect(() => loadConfig({ DATABASE_URL: url })).toThrow(/^DATABASE_URL must be/);
      expect(() => loadConfig({ DATABASE_URL: url })).not.toThrow(/secret/);
    },
  );
});
