import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';
import { test } from 'node:test';

import ts from 'typescript';

import { runDestroy, runGenerate } from '../dist/src/index.js';
import { cli, fixture, projectRoot, snapshot, write } from './helpers.mjs';

const require = createRequire(import.meta.url);
const compiler = require('ember-source/dist/ember-template-compiler.js');
const types = ['component', 'helper', 'modifier', 'service', 'util'];

for (const type of types) {
  test(type + ': creates the implementation and correct test, then removes only its files', async (t) => {
    const f = fixture(t);
    const before = snapshot(f.root);
    const result = await runGenerate({ ...f, type, name: 'namespace/example' });
    const prefix = join(f.addonRoot, 'src', type + 's', 'namespace/example');
    assert.ok(result.files.includes(prefix + '.ts'));
    const testFile = join(
      f.testAppRoot,
      'tests',
      type === 'service' || type === 'util' ? 'unit' : 'integration',
      type + 's',
      'namespace/example-test.ts'
    );
    assert.ok(result.files.includes(testFile));
    assert.equal(result.files.length, type === 'component' ? 3 : 2);
    for (const [file, content] of Object.entries(before)) assert.equal(snapshot(f.root)[file], content, file);
    for (const file of result.files) {
      assert.ok(!readFileSync(file, 'utf8').includes('<%'), 'all template placeholders expanded');
      assert.ok(!file.endsWith('.gts') && !file.endsWith('.gjs'));
    }
    if (type === 'component') {
      assert.ok(existsSync(prefix + '.hbs'));
      assert.match(readFileSync(testFile, 'utf8'), /Namespace::Example/);
    }
    if (type === 'helper') assert.match(readFileSync(prefix + '.ts', 'utf8'), /extends Helper</);
    const unrelated = prefix + '.notes.md';
    write(unrelated, 'Keep this file.\n');
    await runDestroy({ ...f, type, name: 'namespace/example' });
    assert.deepEqual(snapshot(f.root), { ...before, [relative(f.root, unrelated)]: 'Keep this file.\n' });
    assert.deepEqual((await runDestroy({ ...f, type, name: 'namespace/example' })).files, []);
  });
}

test('stories are opt-in, colocated, and use the acronym-aware resolver name', async (t) => {
  const f = fixture(t, { stories: true });
  const result = await runGenerate({ ...f, type: 'component', name: 'o-s-s/layout/new-card' });
  const story = join(f.addonRoot, 'src/components/o-s-s/layout/new-card.stories.gts');
  assert.equal(result.files.length, 4);
  assert.match(readFileSync(story, 'utf8'), /OSS::Layout::NewCard/);
  assert.match(readFileSync(story, 'utf8'), /ember-cli-htmlbars/);
  assert.match(readFileSync(story, 'utf8'), /import OSSLayoutNewCard from '\.\/new-card\.ts';/);
  assert.match(readFileSync(story, 'utf8'), /component: OSSLayoutNewCard,/);
  await runDestroy({ ...f, type: 'component', name: 'o-s-s/layout/new-card' });
  assert.ok(!existsSync(story));
});

test('generation and destruction dry runs leave files and directories unchanged', async (t) => {
  const f = fixture(t, { stories: true });
  const command = { ...f, type: 'component', name: 'nested/example' };
  const before = snapshot(f.root, true);
  const result = await runGenerate({ ...command, dryRun: true });
  assert.equal(result.dryRun, true);
  assert.equal(result.files.length, 4);
  assert.deepEqual(snapshot(f.root, true), before);
  await runGenerate(command);
  const generated = snapshot(f.root, true);
  assert.equal((await runDestroy({ ...command, dryRun: true })).files.length, 4);
  assert.deepEqual(snapshot(f.root, true), generated);
});

for (const conflict of ['source', 'test', 'story', 'javascriptSource', 'javascriptTest']) {
  test('preflights a ' + conflict + ' conflict before creating anything', async (t) => {
    const f = fixture(t, { stories: true });
    const paths = {
      source: join(f.addonRoot, 'src/components/nested/example.ts'),
      test: join(f.testAppRoot, 'tests/integration/components/nested/example-test.ts'),
      story: join(f.addonRoot, 'src/components/nested/example.stories.gts'),
      javascriptSource: join(f.addonRoot, 'src/components/nested/example.js'),
      javascriptTest: join(f.testAppRoot, 'tests/integration/components/nested/example-test.js')
    };
    write(paths[conflict], 'Existing work\n');
    const before = snapshot(f.root, true);
    await assert.rejects(runGenerate({ ...f, type: 'component', name: 'nested/example' }), /overwrite/);
    assert.deepEqual(snapshot(f.root, true), before);
  });
}

for (const name of ['../outside', '/absolute', 'foo/../bar', 'foo\\bar', 'foo//bar', '', 'Foo', '123', 'foo.ts']) {
  test('rejects invalid entity name ' + JSON.stringify(name), async (t) => {
    const f = fixture(t);
    const before = snapshot(f.root, true);
    await assert.rejects(runGenerate({ ...f, type: 'helper', name }), /kebab-case/);
    await assert.rejects(runDestroy({ ...f, type: 'helper', name }), /kebab-case/);
    assert.deepEqual(snapshot(f.root, true), before);
  });
}

test('rejects symlinks for both generation and destruction', async (t) => {
  const f = fixture(t);
  const outside = join(f.root, 'outside');
  write(join(outside, 'example.ts'), 'Do not touch.\n');
  symlinkSync(outside, join(f.addonRoot, 'src/components'), 'dir');
  await assert.rejects(runGenerate({ ...f, type: 'component', name: 'example' }), /symlink/);
  await assert.rejects(runDestroy({ ...f, type: 'component', name: 'example' }), /symlink/);
  assert.equal(readFileSync(join(outside, 'example.ts'), 'utf8'), 'Do not touch.\n');
  assert.equal(existsSync(join(outside, 'example.hbs')), false);
});

test('configuration supports other addon/test-app layouts and upward discovery', async (t) => {
  const f = fixture(t, { addonPath: 'addon', testAppPath: 'tests/consumer' });
  const result = await runGenerate({ ...f, cwd: join(f.addonRoot, 'src'), type: 'service', name: 'example' });
  assert.ok(result.files.includes(join(f.addonRoot, 'src/services/example.ts')));
  assert.match(
    readFileSync(join(f.testAppRoot, 'tests/unit/services/example-test.ts'), 'utf8'),
    /@fixture\/addon\/services\/example/
  );
});

test('explicit configuration paths are relative to cwd, package paths are relative to configuration', async (t) => {
  const f = fixture(t);
  const config = join(f.root, 'config/custom.mjs');
  write(config, "export default { addonRoot: '../packages/addon', testAppRoot: '../packages/test-app' };\n");
  const result = await runGenerate({
    cwd: f.addonRoot,
    config: '../../config/custom.mjs',
    type: 'util',
    name: 'example'
  });
  assert.ok(result.files.includes(join(f.addonRoot, 'src/utils/example.ts')));
});

for (const config of [{ stories: 'yes' }, { appReexports: 'app-reexports.json' }, { addonRoot: '' }]) {
  test('reports malformed configuration ' + JSON.stringify(config), async (t) => {
    const f = fixture(t, { config });
    await assert.rejects(
      runGenerate({ ...f, type: 'helper', name: 'example' }),
      /stories|Unknown configuration|addonRoot/
    );
  });
}

test('rejects unsupported blueprint/entity combinations', async (t) => {
  const f = fixture(t);
  await assert.rejects(
    runGenerate({ ...f, type: 'component', name: 'example', blueprint: 'function' }),
    /Unsupported blueprint/
  );
  await assert.rejects(runGenerate({ ...f, type: 'route', name: 'example' }), /Unknown entity/);
});

test('leaves explicit exports and legacy metadata byte-for-byte unchanged', async (t) => {
  const f = fixture(t, { exports: { './existing': './dist/existing.js' } });
  const before = snapshot(f.root);
  await runGenerate({ ...f, type: 'helper', name: 'example' });
  for (const file of [
    'package.json',
    'app-reexports.json',
    'rollup.config.mjs',
    'src/index.ts',
    'src/template-registry.ts',
    'styles/addon.less'
  ]) {
    const key = relative(f.root, join(f.addonRoot, file));
    assert.equal(snapshot(f.root)[key], before[key]);
  }
});

test('all variants generate valid TypeScript and Handlebars, compatible with Ember 3.28 declarations', async (t) => {
  const f = fixture(t, { stories: true });
  for (const type of types) await runGenerate({ ...f, type, name: 'namespace/' + type + '-example' });
  for (const type of ['helper', 'modifier']) {
    await runGenerate({ ...f, type, blueprint: 'function', name: 'namespace/' + type + '-function' });
  }
  for (const [name, content] of Object.entries(snapshot(f.root))) {
    if (name.endsWith('.ts')) {
      const transformed = ts.transpileModule(content, {
        fileName: name,
        reportDiagnostics: true,
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }
      });
      assert.deepEqual(transformed.diagnostics, [], name);
    }
    if (name.endsWith('.hbs')) compiler.precompile(content);
    const tick = String.fromCharCode(96);
    const hbs = new RegExp('hbs' + tick + '([^' + tick + ']*)' + tick, 'g');
    for (const match of content.matchAll(hbs)) compiler.precompile(match[1]);
  }
  const functionHelper = readFileSync(join(f.addonRoot, 'src/helpers/namespace/helper-function.ts'), 'utf8');
  assert.match(functionHelper, /helper</, 'functional helpers retain the Ember wrapper');
  assert.match(
    readFileSync(join(f.addonRoot, 'src/services/namespace/service-example.ts'), 'utf8'),
    /declare module '@ember\/service'/
  );
  assert.match(require('ember-source/package.json').version, /^3\.28\./);
  assert.match(require('ember-modifier/package.json').version, /^3\./);
  write(join(f.root, 'tsconfig.json'), {
    compilerOptions: {
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      module: 'ESNext',
      moduleResolution: 'bundler',
      target: 'ES2022',
      types: ['ember__component', 'ember__object', 'ember__service'],
      typeRoots: [join(projectRoot, 'node_modules/@types')]
    },
    include: [join(f.addonRoot, 'src/**/*.ts')]
  });
  const result = spawnSync(
    process.execPath,
    [join(projectRoot, 'node_modules/typescript/bin/tsc'), '-p', join(f.root, 'tsconfig.json')],
    { encoding: 'utf8' }
  );
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('CLI supports help, aliases, dry runs, explicit config, and useful errors', (t) => {
  const f = fixture(t);
  const invoke = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: f.root, encoding: 'utf8' });
  const help = invoke('--help');
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /dry-run/);
  const before = snapshot(f.root, true);
  const preview = invoke('generate', 'component', 'o-s-s/example', '--dry-run');
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /Would create/);
  assert.deepEqual(snapshot(f.root, true), before);
  const generated = invoke('g', 'helper', 'example', '--config', f.config);
  assert.equal(generated.status, 0, generated.stderr);
  const conflict = invoke('generate', 'helper', 'example');
  assert.notEqual(conflict.status, 0);
  assert.match(conflict.stderr, /overwrite/);
  assert.notEqual(invoke('generate', 'unknown', 'example').status, 0);
  const destroyed = invoke('d', 'helper', 'example');
  assert.equal(destroyed.status, 0, destroyed.stderr);
  assert.deepEqual(
    snapshot(f.root),
    Object.fromEntries(Object.entries(before).filter(([file]) => !file.endsWith('/')))
  );
});
