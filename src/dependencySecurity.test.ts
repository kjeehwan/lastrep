import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { satisfies } = require('semver') as {
  satisfies: (version: string, range: string) => boolean;
};
function readLock(path: string) {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as {
    packages: Record<string, { version?: string; name?: string }>;
  };
}
const lock = readLock('../package-lock.json');

describe('dependency security floors', () => {
  it.each([
    ['protobufjs', '>=7.6.5'],
    ['shell-quote', '>=1.8.5'],
    ['websocket-driver', '>=0.8.3'],
    ['cross-spawn', '>=7.1.1'],
    ['ws', '>=7.5.14 <8 || >=8.23.0'],
    ['zod', '>=4.6.6'],
    ['terser', '>=5.51.3'],
    ['@grpc/grpc-js', '>=1.13.6'],
    ['vitest', '>=4.1.12'],
    ['decode-uri-component-patched', '>=0.5.1'],
  ])('%s stays above its patched version', (name, range) => {
    const entries = Object.entries(lock.packages).filter(([path]) =>
      path.endsWith(`node_modules/${name}`),
    );
    expect(entries.length).toBeGreaterThan(0);
    for (const [path, entry] of entries) {
      expect(satisfies(entry.version ?? '0.0.0', range), path).toBe(true);
    }
  });

  it('does not contain an old decoder hidden under another dependency', () => {
    for (const [path, entry] of Object.entries(lock.packages)) {
      if ((path.endsWith('node_modules/decode-uri-component') ||
        entry.name === 'decode-uri-component') && entry.version) {
        expect(satisfies(entry.version, '>=0.5.1'), path).toBe(true);
      }
    }
  });
});

describe('server dependency security floors', () => {
  it.each([
    ['functions', 'websocket-driver', '>=0.8.3'],
    ['assistant-connector', 'websocket-driver', '>=0.8.3'],
    ['functions', 'cross-spawn', '>=7.1.1'],
    ['functions', 'body-parser', '>=2.4.0'],
    ['functions', 'zod', '>=4.6.6'],
  ])('%s keeps %s at %s', (project, name, range) => {
    const { packages } = readLock('../' + project + '/package-lock.json');
    for (const [path, entry] of Object.entries(packages)) {
      if (path.endsWith('node_modules/' + name)) {
        expect(satisfies(entry.version ?? '0.0.0', range), path).toBe(true);
      }
    }
  });
});
