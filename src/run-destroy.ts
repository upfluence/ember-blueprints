import { unlinkSync } from 'node:fs';

import { resolveOptions } from './config.js';
import { displayFiles, fileStat, planFiles, validatePaths } from './plan.js';
import type { CommandOptions, CommandResult } from './types.js';

export async function runDestroy(command: CommandOptions): Promise<CommandResult> {
  const options = await resolveOptions(command);
  const planned = planFiles(options, true);
  validatePaths(planned);
  const files = planned.filter((file) => fileStat(file.path));
  if (!options.dryRun) for (const file of files) unlinkSync(file.path);
  return { dryRun: options.dryRun, files: displayFiles(files) };
}
