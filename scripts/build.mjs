import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
rmSync(new URL('../dist/', import.meta.url), { recursive: true, force: true });
execFileSync(
  process.execPath,
  [fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url)), '--project', 'tsconfig.build.json'],
  {
    cwd: root,
    stdio: 'inherit'
  }
);
cpSync(new URL('../src/blueprints/', import.meta.url), new URL('../dist/src/blueprints/', import.meta.url), {
  recursive: true
});
chmodSync(new URL('../dist/bin/ember-blueprints.js', import.meta.url), 0o755);
