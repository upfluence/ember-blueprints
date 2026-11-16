import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = fileURLToPath(new URL('../', import.meta.url));
export const cli = join(projectRoot, 'dist/bin/ember-blueprints.js');

export function write(file, content) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content, null, 2) + '\n');
}

export function snapshot(root, directories = false) {
  const result = {};
  function visit(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = join(directory, entry.name);
      const name = relative(root, file).split('\\').join('/');
      if (entry.isDirectory()) {
        if (directories) result[name + '/'] = null;
        visit(file);
      } else if (entry.isSymbolicLink()) {
        result[name] = 'symlink';
      } else {
        result[name] = readFileSync(file, 'utf8');
      }
    }
  }
  visit(root);
  return result;
}

export function fixture(t, options = {}) {
  const temp = join(projectRoot, 'tmp');
  mkdirSync(temp, { recursive: true });
  const root = mkdtempSync(join(temp, 'fixture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const addonPath = options.addonPath ?? 'packages/addon';
  const testAppPath = options.testAppPath ?? 'packages/test-app';
  const addonRoot = join(root, addonPath);
  const testAppRoot = join(root, testAppPath);
  write(join(root, 'package.json'), { private: true, type: 'module' });
  write(join(addonRoot, 'package.json'), {
    name: '@fixture/addon',
    type: 'module',
    'ember-addon': { version: 2 },
    exports: options.exports ?? {
      './*': { types: './declarations/*.d.ts', default: './dist/*.js' },
      './styles/*': './styles/*',
      './build/custom.cjs': './build/custom.cjs'
    },
    typesVersions: { '*': { '*': ['declarations/*'] } }
  });
  write(join(testAppRoot, 'package.json'), { name: 'fixture-test-app', private: true });
  write(join(addonRoot, 'rollup.config.mjs'), '// Rollup owns registrations.\nexport default {};\n');
  write(join(addonRoot, 'src/index.ts'), '// Existing barrel must remain unchanged.\nexport {};\n');
  write(join(addonRoot, 'src/template-registry.ts'), 'export default interface Registry {}\n');
  write(join(addonRoot, 'app-reexports.json'), { 'helpers/existing.js': ['default', 'named'] });
  write(join(addonRoot, 'styles/addon.less'), '@color: red;\n');
  const config = join(root, 'ember-blueprints.config.mjs');
  write(
    config,
    'export default ' +
      JSON.stringify({
        addonRoot: addonPath,
        testAppRoot: testAppPath,
        ...(options.stories === undefined ? {} : { stories: options.stories }),
        ...options.config
      }) +
      ';\n'
  );
  return { root, addonRoot, testAppRoot, config, cwd: root };
}
