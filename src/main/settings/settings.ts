//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import fs from 'fs-extra';
import path from 'path';
import semver from 'semver';
import chokidar, { FSWatcher } from 'chokidar';
import lodash from 'lodash';

import os from 'os';
import { Notification } from './../utils/notification';

import { version } from './../../../package.json';

/**
 * This type is used to define all possible events which can be emitted by the
 * PropertyChangeEmitter class below.
 */
type PropertyChangeEvents<T> = {
  [K in keyof T]: (newValue: T[K], oldValue: T[K]) => void;
};

/**
 * This type is used to make all properties of an object readonly. It is used to make sure
 * that the settings object cannot be modified from outside of the class except through
 * the `set()` method.
 */
export type DeepReadonly<T> = {
  readonly [K in keyof T]: T[K] extends object ? DeepReadonly<T[K]> : T[K];
};

/**
 * This class is used to emit events when a property of the Settings object changes. The
 * main purpose of this class is to provide type safety when connecting to events: The
 * `onChange()` method only accepts keys from `T` and the listener function must take two
 * values which correspond to the values of the given key in `T`.
 *
 * @template T The type of the object which contains the properties.
 */
class PropertyChangeEmitter<T> {
  private propertyListeners: Partial<
    Record<keyof T, Array<PropertyChangeEvents<T>[keyof T]>>
  > = {};

  /**
   * Connects the given listener to the given key. The listener will be called whenever
   * the given event is emitted.
   *
   * @param key The key to listen to. This must be a key of `T`.
   * @param listener The listener function which will be called when the event is emitted.
   *   The function must take two arguments of the same type as the property corresponding
   *   to the given key. The first argument is the new value, the second argument is the
   *   old value.
   */
  public onChange<K extends keyof T>(key: K, listener: PropertyChangeEvents<T>[K]) {
    if (!this.propertyListeners[key]) {
      this.propertyListeners[key] = [];
    }

    this.propertyListeners[key].push(listener);
  }

  /**
   * Disconnects the given listener from the given event. The listener will no longer be
   * called when the event is emitted.
   *
   * @param key The key to disconnect from. This must be a key of `T`.
   * @param listener The listener function to disconnect.
   */
  public disconnect<K extends keyof T>(key: K, listener: PropertyChangeEvents<T>[K]) {
    const listeners = this.propertyListeners[key];
    if (listeners) {
      const index = listeners.indexOf(listener);
      if (index >= 0) {
        listeners.splice(index, 1);
      }
    }
  }

  /** Disconnects all listeners from all propertyListeners. */
  public disconnectAll() {
    this.propertyListeners = {};
  }

  /**
   * Emits the listeners for the given key. This will call all listeners which are
   * connected to the given event. It is called automatically by the `set()` method of the
   * Settings class.
   *
   * @param key The key to emit an event for. This must be a key of `T`.
   * @param newValue The new value of the property.
   * @param oldValue The old value of the property.
   */
  protected emit<K extends keyof T>(key: K, newValue: T[K], oldValue: T[K]) {
    const listeners = this.propertyListeners[key];
    if (listeners) {
      listeners.forEach((listener) => listener(newValue, oldValue));
    }
  }
}

/** The options object which can be passed to the constructor. */
type Options<T> = {
  /** The name of the settings object. Will be used during console logging. */
  name: string;

  /** The directory in which the settings file should be stored. */
  directory: string;

  /** The name of the settings file, including the '.json' extension. */
  file: string;

  /** If set to true, no notification will be shown when the JSON file cannot be written. */
  ignoreWriteProtectedConfigFiles?: boolean;

  /** This will be called to create a default settings object. */
  defaults: () => T;

  /**
   * This will be called to load the settings from the JSON file. If required, it should
   * try to migrate the settings to the current version. If a migration is performed,
   * `didMigration` should be set to true. If this is the case, the migrated settings will
   * be saved to disk again to avoid having to migrate them again in the future.
   *
   * If an error occurs while loading the settings, it should throw an error. It will be
   * caught by the Settings class and an error message will be shown to the user.
   */
  load: (content: object) => {
    settings: T;
    didMigration: boolean;
  };
};

/**
 * This class can be used to persistently store user settings. The settings are stored in
 * a JSON file the user's config directory. The settings are loaded when the class is
 * instantiated and are automatically saved when the `set()` method is called.
 * Additionally, the class emits events when a setting changes.
 *
 * @template T The type of the settings object.
 */
export class Settings<T extends object> extends PropertyChangeEmitter<T> {
  /** This is the path to the settings file. */
  public readonly filePath: string;

  /** This is the watcher which is used to watch the settings file for changes. */
  private watcher: FSWatcher | null;

  /** This array contains all listeners which are called when a setting changes. */
  private anyChangeListeners: Array<
    (newSettings: T, oldSettings: T, changedKeys: Array<keyof T>) => void
  > = [];

  /**
   * This is the current settings object. It is loaded from the settings file when the
   * class is instantiated. It is updated when the `set()` method is called or when the
   * settings file changes on disk.
   */
  private settings: T;

  /**
   * Creates a new settings object. If the settings file does not exist yet, the default
   * settings are used. If the settings file exists but does not contain all properties,
   * the missing properties are added from the default settings. If the settings file
   * contains invalid JSON, the original file is backed up and defaults are restored.
   *
   * See documentation of the class for more details.
   *
   * @param options The options
   */
  constructor(private options: Options<T>) {
    super();

    this.filePath = path.join(options.directory, options.file);
    this.settings = this.loadSettings();

    // Watch the settings file for changes.
    this.setupWatcher();
  }

  /**
   * Returns the current settings object or the value of a single property. The settings
   * are not loaded from disk, so this method is very cheap to call.
   *
   * @param key The key of the property to return. If not set, the whole settings object
   *   is returned.
   * @returns The current settings object or the value of a single property.
   */
  public get(): DeepReadonly<T>;
  public get<K extends keyof T>(key: K): DeepReadonly<T[K]>;
  public get<K extends keyof T>(key?: K): DeepReadonly<T> | DeepReadonly<T[K]> {
    return this.getMutable(key);
  }

  /**
   * This method is similar to `get()`, but it returns a mutable version of the settings
   * object. This method is provided for convenience, but it should be used with care.
   * Changing the returned object does not trigger any events and does not save the
   * settings to disk.
   *
   * @param key The key of the property to return. If not set, the whole settings object
   *   is returned.
   * @returns The current settings object or the value of a single property.
   */
  public getMutable(): T;
  public getMutable<K extends keyof T>(key: K): T[K];
  public getMutable<K extends keyof T>(key?: K): T | T[K] {
    if (key === undefined) {
      return this.settings;
    } else {
      return this.settings[key];
    }
  }

  /**
   * Sets the given settings. All properties which are not present in the given object are
   * left unchanged. The settings are saved to disk and events are emitted for all
   * properties which have changed.
   *
   * This is a rather expensive operation. If you want to change multiple properties at
   * once, you should avoid calling this method multiple times.
   *
   * @param newSettings The new settings object.
   * @param emitEvents Whether events should be emitted for the changed properties.
   */
  public set(newSettings: Partial<T>, emitEvents = true) {
    if (this.watcher) {
      const oldSettings = { ...this.settings };
      this.settings = { ...this.settings, ...newSettings };
      this.saveSettings(this.settings);

      if (emitEvents) {
        this.emitEvents(this.settings, oldSettings);
      }
    }
  }

  /**
   * Connects the given listener to all events. The listener will be called whenever any
   * setting changes. The callback function will be called after the specific event
   * listeners registered with `onChange()` are called.
   *
   * @param listener The listener function which will be called when any setting changes.
   */
  public onAnyChange(
    listener: (newSettings: T, oldSettings: T, changedKeys: Array<keyof T>) => void
  ) {
    this.anyChangeListeners.push(listener);
  }

  /**
   * Disconnects the given listener from all events. The listener will no longer be called
   * when any setting changes.
   *
   * @param listener The listener function to disconnect.
   */
  public disconnectAnyChange(
    listener: (newSettings: T, oldSettings: T, changedKeys: Array<keyof T>) => void
  ) {
    const index = this.anyChangeListeners.indexOf(listener);
    if (index >= 0) {
      this.anyChangeListeners.splice(index, 1);
    }
  }

  /** Closes the watcher and stops listening for changes. */
  public close() {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
    }

    this.disconnectAll();
  }

  /** Sets up the watcher to watch the settings file for changes. */
  private setupWatcher() {
    this.watcher = chokidar.watch(this.filePath, { ignoreInitial: true });
    this.watcher.on('change', () => {
      const oldSettings = { ...this.settings };
      try {
        this.settings = this.loadSettings();
      } catch (error) {
        console.error(
          `Error loading ${this.options.name}:`,
          error instanceof Error ? error.message : error
        );
        return;
      }

      this.emitEvents(this.settings, oldSettings);
    });
  }

  /**
   * Loads the settings from disk.
   *
   * If the settings file does not exist yet, a new one is created with the default
   * settings.
   *
   * If the settings file was created with an older version of Kando, it is migrated to
   * the current version and a backup is created in the user's config directory.
   *
   * If the settings file contains a syntax error, an exception is thrown.
   *
   * @returns The current settings object.
   */
  private loadSettings(): T {
    try {
      console.log(`Loading ${this.options.name} from`, this.filePath);
      const data = fs.readJSONSync(this.filePath);

      // If this.options.ignoreWriteProtectedConfigFiles was not set at construction time,
      // we will try to read this from the settings file.
      this.options.ignoreWriteProtectedConfigFiles ??=
        data.ignoreWriteProtectedConfigFiles ?? false;

      // Try reading the version field to determine whether we need to create a backup.
      // This feature was introduced in version 2.1.0, so we assume that if the version
      // field is not present, the settings file was created with an older version of
      // Kando and we need to create a backup.
      const oldVersion = typeof data.version === 'string' ? data.version : '2.0.0';
      const oldVersionParsed = semver.coerce(oldVersion);
      const currentVersionParsed = semver.coerce(version);

      // If parsing the version field fails for some reason, we will create a backup to
      // be safe.
      if (
        !oldVersionParsed ||
        !currentVersionParsed ||
        semver.compare(oldVersionParsed, currentVersionParsed) !== 0
      ) {
        this.createBackup(oldVersion, data);
      }

      // If the settings file was created with a new major version of Kando, we will not
      // load it as it is very likely to be incompatible. We show an error message
      // notifying the user about this and keep the default settings.
      if (
        oldVersionParsed &&
        currentVersionParsed &&
        semver.major(oldVersionParsed) > semver.major(currentVersionParsed)
      ) {
        Notification.show({
          title: `Incompatible settings discovered!`,
          message: `The ${this.options.name} file was created with a newer major version of Kando and cannot be loaded. Defaults have been restored and a backup of the original file has been created in the backups folder.`,
          type: 'error',
        });

        return this.options.defaults();
      }

      // If the settings file was created with a newer minor version of Kando, we will try
      // to load it but this may fail. We show a warning notifying the user about this.
      if (
        oldVersionParsed &&
        currentVersionParsed &&
        semver.compare(oldVersionParsed, currentVersionParsed) > 0
      ) {
        Notification.show({
          title: `Possibly incompatible settings discovered!`,
          message: `The ${this.options.name} file was created with a newer version of Kando and may not be fully compatible. A backup of the file has been created in the backups folder just to be safe.`,
          type: 'info',
        });
      }

      const { settings, didMigration } = this.options.load(data);

      // Check if the settings need to be migrated to the current version.
      if (didMigration) {
        this.saveSettings(settings);
      }

      return settings;
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        // The settings file does not exist yet. Create it.
        const defaultSettings = this.options.defaults();
        this.saveSettings(defaultSettings);
        return defaultSettings;
      } else if (error instanceof SyntaxError) {
        console.error(`Corrupted ${this.options.name} file:`, error.message);
        if (!this.createBackup('corrupted', {})) {
          throw error;
        }

        const defaultSettings = this.options.defaults();
        this.saveSettings(defaultSettings);
        Notification.show({
          title: `Corrupted ${this.options.name} discovered`,
          message: `Defaults have been restored and a backup of the original file has been created in the backups folder.`,
          type: 'error',
        });
        return defaultSettings;
      } else {
        throw error;
      }
    }
  }

  /**
   * Saves the given settings to disk. During this operation, the watcher is stopped and
   * restarted afterwards so that this does not trigger reloads.
   *
   * @param updatedSettings The new settings object.
   */
  private saveSettings(updatedSettings: T) {
    this.watcher?.unwatch(this.filePath);
    try {
      fs.writeJSONSync(this.filePath, updatedSettings, { spaces: 2 });
    } catch (error) {
      this.handleWriteError(error.code, updatedSettings, this.options.file);
    }
    this.watcher?.add(this.filePath);
  }

  /**
   * Emits events for all properties which have changed.
   *
   * @param newSettings The new settings object.
   * @param oldSettings The old settings object.
   */
  private emitEvents(newSettings: T, oldSettings: T) {
    const changedKeys: Array<keyof T> = [];

    for (const key in newSettings) {
      if (
        Object.prototype.hasOwnProperty.call(newSettings, key) &&
        !lodash.isEqual(newSettings[key], oldSettings[key])
      ) {
        this.emit(key, newSettings[key], oldSettings[key]);
        changedKeys.push(key);
      }
    }

    if (changedKeys.length > 0) {
      this.anyChangeListeners.forEach((listener) =>
        listener(newSettings, oldSettings, changedKeys)
      );
    }
  }

  /**
   * Creates a backup of the settings file in the user's config directory. The backup is
   * created with a timestamp in the filename to avoid overwriting existing backups.
   *
   * @param oldVersion The version of the app when the settings file was last modified.
   * @param contents The contents of the settings file to back up.
   */
  private createBackup(oldVersion: string, contents: object): boolean {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = this.options.file.replace(
      '.json',
      `-${oldVersion}-${timestamp}.json`
    );

    const backupDirectory = path.join(this.options.directory, 'backups');
    const backupFile = path.join(backupDirectory, fileName);

    console.log(
      `Creating backup of ${this.options.name} file: ${this.filePath} as ${backupFile}`
    );

    try {
      fs.mkdirSync(backupDirectory, { recursive: true });
      fs.copyFileSync(this.filePath, backupFile);
      return true;
    } catch (error) {
      this.handleWriteError(error.code, contents, fileName);
      return false;
    }
  }

  /**
   * If writing to the settings file fails, we will create a copy of the settings file in
   * a temporary directory.
   *
   * @param error The error which occurred while writing to the settings file.
   * @param contents The contents of the settings file which could not be written.
   * @param fileName The name of the file which could not be written.
   */
  private handleWriteError(errorCode: string, contents: object, fileName: string) {
    const temporaryBaseDirectory = path.join(os.tmpdir(), 'kando');
    fs.mkdirSync(temporaryBaseDirectory, { recursive: true });

    const temporaryDirectory = path.join(temporaryBaseDirectory, fileName);
    fs.writeJSONSync(temporaryDirectory, contents, { spaces: 2 });

    // Check if the error is a read-only error as other errors should never be silenced.
    const isReadOnlyError =
      errorCode === 'EROFS' || errorCode === 'EACCES' || errorCode === 'EPERM';
    const errorMessage = isReadOnlyError
      ? `The ${fileName} file was read-only. It will temporarily be saved to ${temporaryDirectory}. Set ignoreWriteProtectedConfigFiles to 'true' to silence this warning`
      : `There was an error while writing ${fileName}. It will be temporarily saved to ${temporaryDirectory}`;

    // If the config option ignoreWriteProtectedConfigFiles is not set or the error is not
    // a read-only error, notify the user that their hard work has not been permanently
    // saved.
    if (!this.options.ignoreWriteProtectedConfigFiles || !isReadOnlyError) {
      Notification.show({
        title: 'Could not save settings file',
        message: errorMessage,
        type: 'error',
      });
    }
  }
}
