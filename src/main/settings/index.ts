//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

export * from './exported-menu';
export * from './general-settings';
export * from './menu-settings';
export * from './settings';
export * from './settings-window-state';

import { app } from 'electron';
import fs from 'fs-extra';
import path from 'path';

/**
 * The directory where the settings files are stored. Initialized by the first call to
 * `getConfigDirectory()`.
 */
let configDirectory: string | null = null;

/** Name of the json file that enables portable mode. */
export const portableJsonFileName: string = 'portableMode.json';

/** Resolves the config location without creating it or changing the app's settings. */
export function resolveConfigDirectory(customDirectory?: string): string {
  const executableDirectory = path.dirname(process.execPath);
  if (customDirectory) {
    return path.resolve(executableDirectory, customDirectory);
  }

  const portableConfigPath = path.join(executableDirectory, portableJsonFileName);
  let portableMode;
  try {
    portableMode = fs.readJSONSync(portableConfigPath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return app.getPath('userData');
    }
    throw error;
  }

  if (!portableMode?.configDirectory) {
    throw new Error('"configDirectory" field is missing or empty');
  }
  return path.resolve(executableDirectory, portableMode.configDirectory);
}

/** Returns the app's settings directory, creating it on first use. */
export function getConfigDirectory(): string {
  if (configDirectory === null) {
    try {
      configDirectory = resolveConfigDirectory();
      fs.mkdirSync(configDirectory, { recursive: true });
    } catch (error) {
      console.error('Error resolving config directory:', error);
      configDirectory = app.getPath('userData');
    }
    console.log(`Settings directory: ${configDirectory}`);
  }
  return configDirectory;
}

/** Creates the custom config directory, if needed, and uses it for subsequent reads. */
export function assignCustomConfigDirectory(customDirectory: string) {
  try {
    const directory = resolveConfigDirectory(customDirectory);
    fs.mkdirSync(directory, { recursive: true });
    configDirectory = directory;
    console.log(`Custom config directory: ${configDirectory}`);
  } catch (error) {
    console.error('Error creating custom config directory:', error);
  }
}

/** Resets the config directory for testing purposes. Should only be used for unit tests. */
export function resetConfigDirectoryForTesting() {
  configDirectory = null;
}
