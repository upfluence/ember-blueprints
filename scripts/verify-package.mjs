import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

const project = fileURLToPath(new URL('../', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'ember-blueprints-pack-'));
const consumer = join(temp, 'consumer');
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function write(file, content) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
}

function run(command, args, cwd = consumer) {
  return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function pack(args, cwd) {
  const output = run(npm, args, cwd);
  const start = output.indexOf('[\n');
  assert.notEqual(start, -1, 'npm pack emitted its JSON result');
  return JSON.parse(output.slice(start));
}

function typecheck(files, options) {
  const program = ts.createProgram(files, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    strict: true,
    skipLibCheck: true,
    types: [],
    ...options
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.equal(
    diagnostics.length,
    0,
    ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCanonicalFileName: (file) => file,
      getCurrentDirectory: () => consumer,
      getNewLine: () => '\n'
    })
  );
  return program;
}

try {
  const [packed] = pack(['pack', '--json', '--pack-destination', temp], project);
  const files = packed.files.map((file) => file.path);
  assert.ok(files.includes('dist/bin/ember-blueprints.js'));
  assert.ok(files.includes('dist/src/index.d.ts'));
  assert.equal(files.filter((file) => file.startsWith('dist/src/blueprints/')).length, 14);
  assert.ok(!files.some((file) => /^(src|tests|node_modules|tmp)\//.test(file)));
  write(join(consumer, 'package.json'), {
    name: 'ember-blueprints-smoke',
    private: true,
    type: 'module',
    dependencies: { '@upfluence/ember-blueprints': 'file:' + join(temp, packed.filename) }
  });
  write(join(consumer, 'packages/addon/package.json'), {
    name: '@fixture/addon',
    version: '0.0.0',
    type: 'module',
    'ember-addon': { version: 2 },
    files: ['dist', 'declarations'],
    exports: { './*': { types: './declarations/*.d.ts', default: './dist/*.js' } },
    typesVersions: { '*': { '*': ['declarations/*'] } }
  });
  write(join(consumer, 'packages/test-app/package.json'), { name: 'test-app', private: true });
  write(
    join(consumer, 'ember-blueprints.config.mjs'),
    "export default { addonRoot: 'packages/addon', testAppRoot: 'packages/test-app', stories: true };\n"
  );
  run(pnpm, ['install', '--ignore-scripts', '--no-frozen-lockfile']);
  const executable = join(
    consumer,
    'node_modules/.bin/ember-blueprints' + (process.platform === 'win32' ? '.cmd' : '')
  );
  const commands = [
    ['component'],
    ['helper'],
    ['helper', 'function'],
    ['modifier'],
    ['modifier', 'function'],
    ['service'],
    ['util']
  ];
  for (const [type, blueprint] of commands) {
    const args = [type, 'namespace/example', ...(blueprint ? ['--blueprint', blueprint] : [])];
    assert.match(run(executable, ['generate', ...args, '--dry-run']), /Would create/);
    run(executable, ['generate', ...args]);
    run(executable, ['destroy', ...args]);
  }
  const moduleUrl = JSON.parse(
    run(process.execPath, [
      '--input-type=module',
      '-e',
      'console.log(JSON.stringify(import.meta.resolve("@upfluence/ember-blueprints")));'
    ])
  );
  assert.ok(fileURLToPath(moduleUrl).startsWith(join(realpathSync(consumer), 'node_modules') + sep), moduleUrl);
  write(
    join(consumer, 'consumer.ts'),
    [
      "import { runGenerate, type Config } from '@upfluence/ember-blueprints';",
      "const config: Config = { addonRoot: 'packages/addon', testAppRoot: 'packages/test-app' };",
      "void config; void runGenerate({ type: 'component', name: 'example', dryRun: true });"
    ].join('\n')
  );
  typecheck([join(consumer, 'consumer.ts')], { noEmit: true });

  run(executable, ['generate', 'util', 'format-value']);
  const addon = join(consumer, 'packages/addon');
  const utility = join(addon, 'src/utils/format-value.ts');
  write(
    join(addon, 'dist/utils/format-value.js'),
    ts.transpileModule(readFileSync(utility, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
    }).outputText
  );
  const program = typecheck([utility], {
    declaration: true,
    emitDeclarationOnly: true,
    rootDir: join(addon, 'src'),
    outDir: join(addon, 'declarations')
  });
  assert.equal(program.emit().emitSkipped, false);
  const [addonPack] = pack(['pack', '--ignore-scripts', '--json', '--pack-destination', temp], addon);
  assert.ok(!addonPack.files.some((file) => file.path.startsWith('src/')));
  run(pnpm, ['add', '--offline', '--ignore-scripts', 'file:' + join(temp, addonPack.filename)]);
  assert.equal(
    run(process.execPath, [
      '--input-type=module',
      '-e',
      'import { formatValue } from "@fixture/addon/utils/format-value"; console.log(formatValue("packed"));'
    ]).trim(),
    'packed'
  );
  write(
    join(consumer, 'consumer.ts'),
    [
      "import { formatValue } from '@fixture/addon/utils/format-value';",
      "const value: string = formatValue('packed');",
      'void value;'
    ].join('\n')
  );
  typecheck([join(consumer, 'consumer.ts')], { noEmit: true });
  console.log('Packed installation, all seven generator variants, public declarations and wildcard imports verified.');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
