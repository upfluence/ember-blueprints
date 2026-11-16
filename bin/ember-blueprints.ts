#!/usr/bin/env node
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';

import { runDestroy, runGenerate } from '../src/index.js';
import type { Blueprint, EntityType } from '../src/index.js';

try {
  await yargs(hideBin(process.argv))
    .scriptName('ember-blueprints')
    .command(
      ['$0 <command> <type> <name>'],
      'Generate or destroy an entity in an Ember v2 addon',
      (parser) =>
        parser
          .positional('command', { choices: ['generate', 'g', 'destroy', 'd'] as const })
          .positional('type', { choices: ['component', 'helper', 'modifier', 'service', 'util'] as const })
          .positional('name', { type: 'string' })
          .option('blueprint', { choices: ['glimmer', 'class', 'function'] as const })
          .option('config', { type: 'string', describe: 'Configuration file (otherwise search upwards from cwd)' })
          .option('dry-run', { type: 'boolean', default: false, describe: 'Show file changes without writing them' }),
      async (args) => {
        const operation = args.command === 'generate' || args.command === 'g' ? runGenerate : runDestroy;
        const result = await operation({
          type: args.type as EntityType,
          name: args.name as string,
          blueprint: args.blueprint as Blueprint | undefined,
          config: args.config,
          dryRun: args.dryRun
        });
        const verb = args.command === 'generate' || args.command === 'g' ? 'create' : 'remove';
        for (const file of result.files) console.log((result.dryRun ? 'Would ' : '') + verb + ' ' + file);
        if (!result.files.length) console.log('No matching entity files to remove.');
      }
    )
    .strict()
    .help()
    .parseAsync();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
