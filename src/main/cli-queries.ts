//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { app } from 'electron';
import { Option } from 'commander';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

import type { CommandlineOptions } from '../common';

/** Each query returns the value that the CLI serializes to stdout as JSON. */
type CLIQuery = {
  option: Option;
  run: (options: CommandlineOptions) => unknown;
};

export const cliQueries: CLIQuery[] = [
  {
    option: new Option(
      '--list-menus',
      'list saved menus as JSON (name, shortcut, shortcutID)'
    ),
    run: async ({ configDir }) => {
      const { resolveConfigDirectory, readMenuSettingsFile } = await import('./settings');
      const file = path.join(resolveConfigDirectory(configDir), 'menus.json');
      try {
        return readMenuSettingsFile(file).menus.map(({ root, shortcut, shortcutID }) => ({
          name: root.name,
          shortcut,
          shortcutID,
        }));
      } catch (error) {
        if (error.code === 'ENOENT') {
          return [];
        }
        throw error;
      }
    },
  },
];

/** Flush the complete result to the caller's pipe before exiting Electron. */
export async function runQuery(query: CLIQuery, options: CommandlineOptions) {
  if (process.platform === 'darwin') {
    // A GPU helper starting as the query exits can log Mach port errors after the prompt.
    app.commandLine.appendSwitch('in-process-gpu');
  }

  try {
    const result = await query.run(options);
    await pipeline([JSON.stringify(result) + '\n'], process.stdout);
    app.exit(0);
  } catch (error) {
    process.stderr.write(
      `kando ${query.option.long}: ${error instanceof Error ? error.message : error}\n`,
      () => app.exit(1)
    );
  }
}
