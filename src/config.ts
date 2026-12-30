import { camelize, doubleColonize, pascalize } from '@codemod-utils/ember';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { Blueprint, CommandOptions, Config, ResolvedOptions } from './types.js';

const configName = 'ember-blueprints.config.mjs';
const defaults: Record<string, Blueprint> = {
  component: 'glimmer',
  helper: 'class',
  modifier: 'class',
  service: 'class',
  util: 'function'
};

function findConfig(options: CommandOptions): string {
  const cwd = resolve(options.cwd ?? process.cwd());
  if (options.config) return resolve(cwd, options.config);

  let directory = cwd;
  while (true) {
    const file = resolve(directory, configName);
    if (existsSync(file)) return file;
    const parent = dirname(directory);
    if (parent === directory) throw new Error('Could not find ' + configName + '. Pass --config or create one.');
    directory = parent;
  }
}

function packageAt(root: string): { name: string; 'ember-addon'?: { version?: number } } {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  if (typeof pkg.name !== 'string' || !pkg.name) throw new Error('Missing package name in ' + root);
  return pkg;
}

export async function resolveOptions(options: CommandOptions): Promise<ResolvedOptions> {
  if (!Object.hasOwn(defaults, options.type)) throw new Error('Unknown entity type: ' + String(options.type));
  if (
    typeof options.name !== 'string' ||
    isAbsolute(options.name) ||
    !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*)*$/.test(options.name)
  ) {
    throw new Error(
      'Use a kebab-case entity name with optional slash-separated namespaces; paths cannot contain . or ...'
    );
  }

  const blueprint = options.blueprint ?? defaults[options.type];
  const choices =
    options.type === 'helper' || options.type === 'modifier' ? ['class', 'function'] : [defaults[options.type]];
  if (!choices.includes(blueprint)) throw new Error('Unsupported blueprint for ' + options.type + ': ' + blueprint);

  const configPath = findConfig(options);
  const config = (await import(pathToFileURL(configPath).href)).default as Config;
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Export a configuration object.');
  const unknown = Object.keys(config).filter((key) => !['addonRoot', 'testAppRoot', 'stories'].includes(key));
  if (unknown.length) throw new Error('Unknown configuration option: ' + unknown.join(', '));
  if (typeof config.stories !== 'undefined' && typeof config.stories !== 'boolean') {
    throw new Error('stories must be a boolean.');
  }

  function rootFor(key: 'addonRoot' | 'testAppRoot'): string {
    if (typeof config[key] !== 'string' || !config[key]) throw new Error(key + ' must be a nonempty path.');
    const root = realpathSync(resolve(dirname(configPath), config[key]));
    if (!statSync(root).isDirectory()) throw new Error(key + ' must name a directory.');
    return root;
  }

  const addonRoot = rootFor('addonRoot');
  const testAppRoot = rootFor('testAppRoot');
  if (addonRoot === testAppRoot) throw new Error('addonRoot and testAppRoot must be separate packages.');
  const addon = packageAt(addonRoot);
  const testApp = packageAt(testAppRoot);
  if (addon['ember-addon']?.version !== 2) throw new Error('addonRoot must name an Ember v2 addon.');

  return {
    addon: { name: addon.name, root: addonRoot },
    testApp: { name: testApp.name, root: testAppRoot },
    entity: {
      type: options.type,
      name: options.name,
      blueprint,
      fileName: basename(options.name),
      camelizedName: camelize(options.name),
      doubleColonizedName: doubleColonize(options.name),
      pascalizedName: pascalize(options.name)
    },
    stories: config.stories ?? false,
    dryRun: options.dryRun ?? false
  };
}
