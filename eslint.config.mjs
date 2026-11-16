import { buildConfiguration } from '@upfluence/w-conf/eslint';

export default buildConfiguration(
  {
    ignores: ['node_modules/', 'dist/', 'tmp/', 'src/blueprints/'],
    nodeFiles: ['**/*.{js,mjs,ts}']
  },
  {
    files: ['**/*.{mjs,ts}'],
    languageOptions: { sourceType: 'module' }
  }
);
