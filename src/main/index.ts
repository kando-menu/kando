//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { app } from 'electron';
import { program } from 'commander';
import { cliQueries, runQuery } from './cli-queries';

import type { CommandlineOptions } from '../common';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
  app.quit();
  process.exit(0);
}

// Parse command line arguments.
program
  .name('kando')
  .description('The cross-platform pie menu.')
  .version(app.getVersion())
  .option('-m, --menu <menu name>', 'show the menu with the given name')
  .option(
    '-t, --trigger <shortcut>',
    'show the menu with the given shortcut or shortcut ID'
  )
  .option('-s, --settings', 'show the settings')
  .option('--reload-menu-theme', 'reload the current menu theme from disk')
  .option('--reload-sound-theme', 'reload the current sound theme from disk')
  .option('--reload-icon-themes', 'reload the any icon themes from disk')
  .option('--close-menu', 'close the currently open menu');

const actionNames = program.options.map((option) => option.attributeName());
// A query produces one result. Global options registered below apply to every command.
for (const { option } of cliQueries) {
  option.conflicts(program.options.map((registered) => registered.attributeName()));
  program.addOption(option);
}

const options = program
  .option('--config-dir <directory>', 'specify the config directory')
  .allowUnknownOption(true)
  .allowExcessArguments(true)
  .parse()
  .opts<CommandlineOptions>();

// Queries write to the invoking process, even if another instance owns the lock.
const query = cliQueries.find(
  ({ option }) => program.getOptionValueSource(option.attributeName()) === 'cli'
);
if (query) {
  runQuery(query, options);
} else if (app.requestSingleInstanceLock(options)) {
  // Load the desktop app only when this process will actually start it.
  const { startApp }: typeof import('./startup') = require('./startup');
  startApp(options);
} else {
  if (!actionNames.some((name) => program.getOptionValue(name))) {
    console.log(
      'Kando is already running. Use --help for a list of commands to communicate with the running instance!'
    );
  }
  app.quit();
  process.exit(0);
}
