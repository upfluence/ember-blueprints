import { processTemplate } from '@codemod-utils/blueprints';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { PlannedFile, ResolvedOptions } from './types.js';

const blueprintsRoot = fileURLToPath(new URL('./blueprints/run-generate/', import.meta.url));

function templates(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? templates(join(directory, entry.name)) : [join(directory, entry.name)]
  );
}

export function planFiles(options: ResolvedOptions, destroy = false): PlannedFile[] {
  const { entity } = options;
  const sourceDirectory = join(blueprintsRoot, entity.type, entity.blueprint);
  const testDirectory = join(blueprintsRoot, entity.type, '__testAppLocation__');
  const files: PlannedFile[] = [];
  for (const [directory, root, destination] of [
    [sourceDirectory, options.addon.root, join('src', entity.type + 's', entity.name)],
    [
      testDirectory,
      options.testApp.root,
      join(
        'tests',
        entity.type === 'service' || entity.type === 'util' ? 'unit' : 'integration',
        entity.type + 's',
        entity.name + '-test'
      )
    ]
  ]) {
    for (const template of templates(directory)) {
      const templatePath = relative(directory, template);
      if (templatePath.endsWith('.stories.gts') && !options.stories && !destroy) continue;
      files.push({
        root,
        path: resolve(root, templatePath.replace('__fileName__', destination)),
        content: destroy ? '' : processTemplate(readFileSync(template, 'utf8'), { options })
      });
    }
  }
  return files;
}

export function fileStat(file: string): ReturnType<typeof lstatSync> | undefined {
  try {
    return lstatSync(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

export function validatePaths(files: PlannedFile[]): void {
  for (const file of files) {
    const local = relative(file.root, file.path);
    if (!local || isAbsolute(local) || local === '..' || local.startsWith('..' + sep)) {
      throw new Error('Entity path escapes its package: ' + file.path);
    }
    let current = file.root;
    for (const segment of local.split(sep)) {
      current = join(current, segment);
      const stat = fileStat(current);
      if (stat?.isSymbolicLink()) throw new Error('Refusing a symlink in an entity path: ' + current);
      if (current !== file.path && stat && !stat.isDirectory()) throw new Error('Expected a directory: ' + current);
      if (current === file.path && stat && !stat.isFile()) throw new Error('Expected a regular file: ' + current);
    }
  }
}

export function displayFiles(files: PlannedFile[]): string[] {
  return files.map((file) => file.path);
}
