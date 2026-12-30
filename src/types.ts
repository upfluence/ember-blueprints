export type EntityType = 'component' | 'helper' | 'modifier' | 'service' | 'util';
export type Blueprint = 'glimmer' | 'class' | 'function';

export interface Config {
  addonRoot: string;
  testAppRoot: string;
  stories?: boolean;
}

export interface CommandOptions {
  type: EntityType;
  name: string;
  blueprint?: Blueprint;
  config?: string;
  cwd?: string;
  dryRun?: boolean;
}

export interface ResolvedOptions {
  addon: { name: string; root: string };
  testApp: { name: string; root: string };
  entity: {
    type: EntityType;
    name: string;
    blueprint: Blueprint;
    fileName: string;
    camelizedName: string;
    doubleColonizedName: string;
    pascalizedName: string;
  };
  stories: boolean;
  dryRun: boolean;
}

export interface PlannedFile {
  root: string;
  path: string;
  content: string;
}

export interface CommandResult {
  dryRun: boolean;
  files: string[];
}
