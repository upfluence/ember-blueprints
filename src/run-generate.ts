import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { resolveOptions } from './config.js';
import { displayFiles, fileStat, planFiles, validatePaths } from './plan.js';
import type { CommandOptions, CommandResult } from './types.js';

export async function runGenerate(command: CommandOptions): Promise<CommandResult> {
  const options = await resolveOptions(command);
  const files = planFiles(options);
  validatePaths(files);
  const destinations = displayFiles(files);
  const javascriptSiblings = destinations
    .filter((file) => file.endsWith('.ts'))
    .map((file) => file.slice(0, -3) + '.js');
  const conflicts = [...destinations, ...javascriptSiblings].filter(fileStat);
  if (conflicts.length) throw new Error('Refusing to overwrite existing files:\n' + conflicts.join('\n'));

  const result = { dryRun: options.dryRun, files: destinations };
  if (options.dryRun) return result;

  const created: string[] = [];
  try {
    for (const file of files) {
      mkdirSync(dirname(file.path), { recursive: true });
      writeFileSync(file.path, file.content, { flag: 'wx' });
      created.push(file.path);
    }
  } catch (error) {
    for (const file of created.reverse()) unlinkSync(file);
    throw error;
  }
  return result;
}
