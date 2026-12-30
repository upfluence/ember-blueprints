# @upfluence/ember-blueprints

Shared generators for Ember v2 addons. Components use adjacent TypeScript and Handlebars files; rendering tests use `hbs`. Helpers, modifiers, services, and utilities are included.

This is an Upfluence adaptation of [Isaac Lee's blueprints-v2-addon](https://github.com/ijlee2/blueprints-v2-addon-output), built on the community's `@codemod-utils` template and naming utilities. Upstream history and MIT attribution are preserved.

## Requirements

- Node 22.13+ or Node 24 and later; pnpm 10.
- An existing Ember v2 addon and a separate Ember CLI test-app package.
- Generated code targets Ember 3.28-compatible declarations and `ember-modifier` 3.
- Rendering tests expect the test app's existing QUnit, `ember-qunit`, `@ember/test-helpers`, `ember-cli-htmlbars`, and resolver setup. Stories expect the existing Ember Storybook setup.

The generator's Node requirement does not change the supported Ember versions of generated addons.

## Install and configure

Add `@upfluence/ember-blueprints` to `onlyBuiltDependencies` in your `pnpm-workspace.yaml` so pnpm can build the CLI during Git installation. Set `GITHUB_TOKEN` to a token with access to the Upfluence development dependencies on GitHub Packages. Then install from the branch at your workspace root:

```sh
pnpm add -Dw 'git+https://github.com/upfluence/ember-blueprints.git#pn/generators-support'
```

Keep the resulting lockfile entry for reproducible installs. Run `pnpm -w update @upfluence/ember-blueprints` to pick up a newer commit on the branch.

Add `ember-blueprints.config.mjs` at the workspace root:

```js
export default {
  addonRoot: 'packages/my-addon',
  testAppRoot: 'packages/test-app',
  stories: true
};
```

Paths are relative to this configuration file. Both paths must name existing packages; the addon must declare `ember-addon.version: 2`. The CLI searches for the nearest configuration upwards from the current directory, or accepts `--config path/to/config.mjs`. Stories default to disabled.

Add these scripts to the root package:

```json
{
  "scripts": {
    "generate": "ember-blueprints generate",
    "destroy": "ember-blueprints destroy"
  }
}
```

Then run:

```sh
pnpm generate component o-s-s/my-component
pnpm generate helper format-something
pnpm generate modifier track-something
pnpm generate service something
pnpm generate util something
pnpm destroy component o-s-s/my-component
```

From another workspace package, use `pnpm -w generate ...` to invoke the root script. Entity names are kebab-case with optional slash-separated namespaces. Acronyms such as `o-s-s` become `OSS` in angle-bracket invocations.

Helpers and modifiers default to class-based blueprints. Pass `--blueprint function` for a functional variant. Functional helpers retain the Ember `helper()` wrapper; functional modifiers use the API supported by `ember-modifier` 3. Components always use Glimmer classes and paired `.ts`/`.hbs` files. Services use classes, and utilities export named functions.

The aliases `g` and `d` are available on the executable, e.g. `pnpm exec ember-blueprints g helper format-something`.

## Files and conventions

A component named `o-s-s/my-component` generates:

```text
packages/my-addon/src/components/o-s-s/my-component.ts
packages/my-addon/src/components/o-s-s/my-component.hbs
packages/my-addon/src/components/o-s-s/my-component.stories.gts  # when enabled
packages/test-app/tests/integration/components/o-s-s/my-component-test.ts
```

Helpers and modifiers generate a `.ts` implementation and an integration test. Services include a service-registry declaration and a unit test. Utilities generate a named TypeScript function and a unit test. Service and utility tests import through the addon's public package paths.

Stories are `.stories.gts` files whose `component` is the class itself, imported with its extension. Storybook reads the args from its TypeScript signature that way; otherwise it finds none, without any error.

No CSS modules, stylesheet imports, or LESS changes are generated. Existing stylesheet conventions stay under the addon's control.

Generation validates all destinations and refuses existing files before writing, including JavaScript siblings of planned TypeScript files. Both commands reject invalid names and symlinked destinations. Destruction removes only the known implementation, template, test, and component story paths. Destruction also finds a component's story if stories have since been disabled. Empty directories may remain after destruction.

Use `--dry-run` on either command to preview the exact paths. It performs validation, including conflict checks, without creating, modifying, or removing files or directories.

## One-time Rollup setup

Rollup owns the public module and resolver-registration policy. Generators never edit `package.json`, Rollup configuration, barrel files, or template registries.

Use wildcard module exports and type mappings, preserving any explicit special exports your addon already needs:

```json
{
  "exports": {
    "./*": {
      "types": "./declarations/*.d.ts",
      "default": "./dist/*.js"
    }
  },
  "typesVersions": {
    "*": {
      "*": ["declarations/*"]
    }
  }
}
```

Do not add a root `"."` export unless the package actually builds a root entrypoint. Retain explicit exports for styles, CommonJS utilities, test-support aliases, and other special entrypoints where applicable.

Configure Rollup patterns to cover the intended generated modules. With `@embroider/addon-dev`, a typical setup includes:

```js
const plugins = [
  addon.publicEntrypoints(['**/*.js', '**/*.ts'], {
    exclude: ['**/*.stories.*']
  }),
  addon.appReexports(['components/**/*.js', 'helpers/**/*.js', 'modifiers/**/*.js', 'services/**/*.js'])
];
```

Adjust those patterns, exclusions, and named re-export rules to your addon's public API. No `app-reexports.json` file is required. Addons using explicit export entries must perform their one-time conversion to wildcards themselves; this tool deliberately leaves existing package metadata untouched.

When stories are enabled, exclude `src/**/*.stories.*` from declaration generation as well as Rollup entrypoints. Configure Storybook to discover the colocated stories. Story templates use resolver names, so the test app must consume the built addon's app re-exports.

The future Rollup-generated Glint registry is separate work. This package does not create, update, or infer template registries.

## Develop and verify

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm verify:package
```

Build before running the generator tests. Tests use temporary fixture workspaces and cover all entity variants, metadata preservation, namespaces, conflicts, dry runs, path validation, and generation/removal round trips. Representative implementations are typechecked with Ember 3.28-compatible DefinitelyTyped declarations; generated Handlebars is parsed with Ember 3.28's template compiler.

Package verification creates and installs a tarball in an isolated temporary consumer. It runs the installed executable for all variants, resolves its public declarations, and checks wildcard JavaScript/type imports against a packed fixture addon. It does not run any existing addon's application suite.

CI uses `upfluence/actions/setup-js@master`, `vars.NODE_VERSION`, and `vars.PNPM_VERSION`. Ensure the configured Node version meets this package's engines requirement and that `PAT_TOKEN` can install the shared Upfluence development configuration. The workflow checks the package; it does not publish.

## Upstream maintenance

The adaptation starts from upstream commit `8ca27147b1a0f2e210c8e7b8eb80d660e7bfb4e7`. Keep `origin` pointing at `upfluence/ember-blueprints` and `upstream` at `ijlee2/blueprints-v2-addon-output`.

Review and merge upstream changes selectively. This fork intentionally replaces the generated workspace-only configuration, template-tag and CSS-module templates, metadata mutators, and addon-creation command. The upstream regeneration scripts have been removed so updates do not overwrite those choices.

The branch is the distribution channel for the shared generator.

## License

MIT, retaining Isaac J. Lee's upstream attribution. See [LICENSE.md](LICENSE.md).
