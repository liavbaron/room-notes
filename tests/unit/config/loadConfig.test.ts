import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/config/loadConfig.js';

describe('loadConfig', () => {
  it('uses port 3000 when none is given', () => {
    expect(loadConfig({})).toEqual({ port: 3000 });
  });

  it('reads the port from the environment', () => {
    expect(loadConfig({ PORT: '8080' })).toEqual({ port: 8080 });
  });

  it.each(['abc', '0', '-1', '65536', '80.5', '', ' '])('refuses the port "%s"', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(/PORT/);
  });
});
