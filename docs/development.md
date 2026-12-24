<!--
SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
SPDX-License-Identifier: CC-BY-4.0
-->

<p align="center">
  <img src="img/banner01.png" alt="Kando — a cross-platform pie menu" width="100%" />
</p>

# Development quick start

This page is a quick start for working from a local checkout.
See the [full source compilation guide](https://kando.menu/compile-from-source/) for platform-specific dependency installation, cloning instructions, and packaging details.
For a map of the code, see the [architecture overview](architecture.md).

## Prerequisites

- Git
- Node.js matching the version in [`.node-version`](../.node-version) (currently 22)
- CMake and a C++ toolchain
- Platform-specific development libraries required to build Kando's native modules

The required native libraries and installation steps vary by operating system.
Follow the [platform-specific prerequisites in the full guide](https://kando.menu/compile-from-source/).
For Nix users, the repository provides a development shell with `nix develop`.

## Install and run

From the repository root:

```sh
npm install
npm start
```

`npm install` installs the dependencies and runs the native-module build (`cmake-js compile`).
`npm start` starts the app through Electron Forge.

## SCSS Modules in VS Code

To enable class name completion, type checking, and Go to Definition for SCSS Modules in VS Code:

1. Install the [TypeScript 7 extension](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview).
2. Run `TypeScript: Enable TypeScript 7` from the Command Palette.
3. In a trusted workspace, allow `sass-content-mapper` to run when prompted.

To verify the setup, open [Button.tsx](../src/settings-renderer/components/common/Button.tsx) and use Go to Definition on `indicator` in `classes.indicator`.
VS Code should take you to `.indicator` in [Button.module.scss](../src/settings-renderer/components/common/Button.module.scss).

If VS Code reports `TS2307` for a `.module.scss` import while `npm run tscheck` passes, check that the editor is using TypeScript 7.1 or later.
You can remove a workspace `typescript.tsdk` setting that points to `node_modules/typescript/lib`, which now contains the TypeScript 6 compatibility package.

## Extending the CLI

`kando --list-menus` prints a JSON array of saved menus in configuration order. Each entry has a `name`, `shortcut`, and `shortcutID`. An unassigned shortcut is an empty string. Use `--config-dir <directory>` to read a specific configuration. A missing menu file produces `[]`, and a read or parse error produces a diagnostic on stderr and a nonzero exit status.

Add a read-only command to `cliQueries` in [cli-queries.ts](../src/main/cli-queries.ts) with its Commander option and a handler that returns the data to serialize. The invoking process writes the JSON and exits, including when Kando is already running. For commands that act on the desktop app, register the option in [index.ts](../src/main/index.ts) and handle it in `KandoApp.handleCommandLine()`.

## Validate changes

Run the checks that apply to the files you changed:

| Command | What it checks |
| --- | --- |
| `npm test` | Unit tests in `test/unit-tests/` |
| `npm run test:e2e` | End-to-end tests in `test/e2e-tests/` (run `npm run package` first) |
| `npm run lint` | ESLint across the repository |
| `npm run prettier` | Formatting of `src/` |
| `npm run tscheck` | TypeScript 7.1 type checking, including SCSS module exports |

Use `npm run tscheck` to select the native TypeScript compiler installed as `@typescript/native`.
ESLint uses the same compiler through its experimental `tsgo` backend for TypeScript files in `src/`.
Both checks run `sass-content-mapper` to infer class names from `.module.scss` files.
The `typescript` package name points to TypeScript 6 for the APIs that `typescript-eslint` and `ts-loader` still use.

Use `npm run format` to apply Prettier formatting to `src/`.
The CI definitions live in [`.github/workflows/checks.yml`](../.github/workflows/checks.yml); CI uses `npm ci` for a clean, lockfile-based dependency install and also checks REUSE license metadata.

## Useful project commands

| Command | Purpose |
| --- | --- |
| `npm start` | Run the app in development |
| `npm run package` | Package the app |
| `npm run make` | Create distributable packages |
| `npm run i18n` | Extract localization strings and regenerate localization types |

Before changing a command or dependency, check [package.json](../package.json), the lockfile, and the CI workflow so local instructions stay aligned with the project.

<p align="center"><img src="img/hr.svg" alt="" /></p>
