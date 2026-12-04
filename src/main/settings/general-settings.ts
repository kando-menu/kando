//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import fs from 'fs-extra';
import semver from 'semver';

import {
  GENERAL_SETTINGS_SCHEMA_V1,
  GeneralSettingsV1,
} from '../../common/settings-schemata/general-settings-v1';

import {
  GENERAL_SETTINGS_SCHEMA_V2,
  GeneralSettingsV2,
} from '../../common/settings-schemata/general-settings-v2';

import { GENERAL_SETTINGS_SCHEMA, GeneralSettings } from '../../common/settings-schemata';

import { getConfigDirectory, Settings } from '.';

import { version } from './../../../package.json';

/**
 * Returns a Settings instance for the general settings. This instance can be used to
 * access the general settings and to save changes to them. This will print an error
 * message to the console if the settings file cannot be loaded or parsed. It will also
 * return null in that case.
 *
 * @returns A Settings instance for the menu settings, or null if an error occurred.
 */
export function getGeneralSettings(): Settings<GeneralSettings> | null {
  try {
    return new Settings<GeneralSettings>({
      name: 'settings',
      file: 'config.json',
      directory: getConfigDirectory(),
      defaults: () => GENERAL_SETTINGS_SCHEMA.parse({}),
      load: (content) => loadGeneralSettings(content),
    });
  } catch (error) {
    console.error(
      'Error loading general settings:',
      error instanceof Error ? error.message : error
    );
    return null;
  }
}

/**
 * Checks whether the given path points to a valid general settings file. If not, an
 * exception is thrown. Returns the parsed (and possibly migrated) settings so that the
 * caller can apply them via the existing Settings instance.
 *
 * @param path The path to check.
 * @returns The parsed and migrated general settings.
 */
export function tryLoadGeneralSettingsFile(path: string): GeneralSettings {
  // First we try to read the file content. This will throw an exception if the file
  // cannot be read.
  const content = fs.readJSONSync(path, 'utf-8');

  // The schema is not very strict as most properties are optional. As a sanity check, we
  // look for the presence of the "version" field.
  if (!('version' in content)) {
    throw new Error(
      'The provided file does not seem to be a valid general settings file.'
    );
  }

  // Now we try to parse the content according to the latest schema. This will throw an
  // exception if the content does not conform to the schema.
  return loadGeneralSettings(content).settings;
}

/**
 * Loads the contents of the settings file and returns an object that conforms to the
 * latest `GeneralSettings` type. If the content does not conform to the current schema,
 * it will be migrated to the current schema.
 *
 * @param content The content of the settings file as an object.
 * @returns An object containing the parsed settings and a boolean indicating whether a
 *   migration was performed.
 */
export function loadGeneralSettings(content: object): {
  settings: GeneralSettings;
  didMigration: boolean;
} {
  // If the version field is not present, we assume this is an old settings file.
  if (!('version' in content)) {
    const settingsV1 = migrateToGeneralSettingsV1(content);
    const settingsV2 = migrateToGeneralSettingsV2(settingsV1, content);
    return { settings: settingsV2, didMigration: true };
  }

  // Settings files written by Kando 3.0.x or earlier use the V1 schema. Starting with
  // Kando 3.1.0, the V2 schema is used. For files written by 3.1.0 or later, we can just
  // parse the settings according to the latest schema and update the version field if
  // necessary.
  const contentVersion = typeof content.version === 'string' ? content.version : '';
  const parsedVersion = semver.coerce(contentVersion);

  if (parsedVersion && semver.lt(parsedVersion, '3.1.0-alpha.0')) {
    const settingsV1 = GENERAL_SETTINGS_SCHEMA_V1.parse(content, { reportInput: true });
    const settingsV2 = migrateToGeneralSettingsV2(settingsV1, content);
    return { settings: settingsV2, didMigration: true };
  } else if (content.version !== version) {
    const settings = GENERAL_SETTINGS_SCHEMA.parse(content, { reportInput: true });

    // Yet we still need to update the version to the current version. We set
    // didMigration to true to indicate that the settings file has been updated.
    settings.version = version;
    return { settings, didMigration: true };
  }

  return {
    settings: GENERAL_SETTINGS_SCHEMA.parse(content, { reportInput: true }),
    didMigration: false,
  };
}

/**
 * The GeneralSettingsV2 format replaces the boolean rmbSelectsParent property with the
 * rightMouseButtonBehavior property. This function migrates a GeneralSettingsV1 object to
 * a GeneralSettingsV2 object. An rmbSelectsParent value of true becomes 'select-parent',
 * a value of false becomes 'close'.
 *
 * Development builds of Kando 3.1.0 still report a version older than 3.1.0 but already
 * store the new properties. As parsing the V1 schema strips them, they are read from the
 * raw settings object. If they are present there and valid, they take precedence over the
 * converted rmbSelectsParent value. Invalid values fall back to the defaults.
 *
 * @param oldSettings The GeneralSettingsV1 object to migrate.
 * @param rawSettings The settings object as read from the file, before parsing.
 * @returns The migrated settings object in the GeneralSettingsV2 format.
 */
function migrateToGeneralSettingsV2(
  oldSettings: GeneralSettingsV1,
  rawSettings: object
): GeneralSettingsV2 {
  console.log('Migrating general settings to GeneralSettingsV2 format...');

  const { shape } = GENERAL_SETTINGS_SCHEMA_V2;
  const raw = rawSettings as Record<string, unknown>;

  const rightMouseButtonBehavior = shape.rightMouseButtonBehavior.safeParse(
    raw.rightMouseButtonBehavior
  );
  const middleMouseButtonBehavior = shape.middleMouseButtonBehavior.safeParse(
    raw.middleMouseButtonBehavior
  );
  const toggleShortcutsShortcut = shape.toggleShortcutsShortcut.safeParse(
    raw.toggleShortcutsShortcut
  );
  const settingsWindowNativeTitlebar = shape.settingsWindowNativeTitlebar.safeParse(
    raw.settingsWindowNativeTitlebar
  );

  // Parsing with the V2 schema drops the old rmbSelectsParent property.
  return GENERAL_SETTINGS_SCHEMA_V2.parse(
    {
      ...oldSettings,
      version,
      rightMouseButtonBehavior:
        raw.rightMouseButtonBehavior !== undefined && rightMouseButtonBehavior.success
          ? rightMouseButtonBehavior.data
          : oldSettings.rmbSelectsParent
            ? 'select-parent'
            : 'close',
      middleMouseButtonBehavior:
        raw.middleMouseButtonBehavior !== undefined && middleMouseButtonBehavior.success
          ? middleMouseButtonBehavior.data
          : undefined,
      toggleShortcutsShortcut:
        raw.toggleShortcutsShortcut !== undefined && toggleShortcutsShortcut.success
          ? toggleShortcutsShortcut.data
          : undefined,
      settingsWindowNativeTitlebar:
        raw.settingsWindowNativeTitlebar !== undefined &&
        settingsWindowNativeTitlebar.success
          ? settingsWindowNativeTitlebar.data
          : undefined,
    },
    { reportInput: true }
  );
}

/**
 * The only real difference between the settings from pre-Kando 2.1.0 times and the
 * GeneralSettingsV1 format is that the latter contains the version field. This function
 * migrates an old settings object to an GeneralSettingsV1 object by adding the version
 * field with its default value.
 *
 * The function also migrates some old properties that were present in Kando 1.8.0 and
 * earlier. These properties were moved to different locations in the settings object.
 *
 * @param oldSettings The old settings object to migrate.
 * @returns The migrated settings object in the GeneralSettingsV1 format.
 */
function migrateToGeneralSettingsV1(oldSettings: object): GeneralSettingsV1 {
  console.log('Migrating potentially old settings to GeneralSettingsV1 format...');

  const migrated = GENERAL_SETTINGS_SCHEMA_V1.parse(oldSettings, { reportInput: true });

  // Up to Kando 1.8.0, there was a settings.editorOptions.showEditorButtonVisible
  // property. This was changed to settings.hideSettingsButton.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = oldSettings as any;
  if (raw.editorOptions?.showEditorButtonVisible === false) {
    migrated.hideSettingsButton = true;
  }

  // Up to Kando 1.8.0, the following properties were stored in a settings.menuOptions
  // object. Later they became top-level properties.
  if (raw.menuOptions) {
    migrated.centerDeadZone = raw.menuOptions.centerDeadZone;
    migrated.minParentDistance = raw.menuOptions.minParentDistance;
    migrated.dragThreshold = raw.menuOptions.dragThreshold;
    migrated.fadeInDuration = raw.menuOptions.fadeInDuration;
    migrated.fadeOutDuration = raw.menuOptions.fadeOutDuration;
    migrated.enableMarkingMode = raw.menuOptions.enableMarkingMode;
    migrated.enableTurboMode = raw.menuOptions.enableTurboMode;
    migrated.hoverModeNeedsConfirmation = raw.menuOptions.hoverModeNeedsConfirmation;
    migrated.gestureMinStrokeLength = raw.menuOptions.gestureMinStrokeLength;
    migrated.gestureMinStrokeAngle = raw.menuOptions.gestureMinStrokeAngle;
    migrated.gestureJitterThreshold = raw.menuOptions.gestureJitterThreshold;
    migrated.gesturePauseTimeout = raw.menuOptions.gesturePauseTimeout;
    migrated.fixedStrokeLength = raw.menuOptions.fixedStrokeLength;
    migrated.rmbSelectsParent = raw.menuOptions.rmbSelectsParent;
    migrated.enableGamepad = raw.menuOptions.enableGamepad;
    migrated.gamepadBackButton = raw.menuOptions.gamepadBackButton;
    migrated.gamepadCloseButton = raw.menuOptions.gamepadCloseButton;
  }

  // Parse the migrated settings again to ensure that the values set above match the
  // schema.
  return GENERAL_SETTINGS_SCHEMA_V1.parse(migrated, { reportInput: true });
}
