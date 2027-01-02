//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import os from 'node:os';
import fs from 'fs';
import fsExtra from 'fs-extra';
import mime from 'mime-types';
import path from 'path';
import json5 from 'json5';
import { ipcMain, shell, Tray, Menu, app, nativeTheme, dialog } from 'electron';
import i18next from 'i18next';
import type { ParseKeys } from 'i18next';

import { MenuWindow } from './menu-window';
import { SettingsWindow } from './settings-window';
import { Backend } from './backends';
import {
  MenuItem,
  Menu as MenuType,
  MenuSettings,
  GeneralSettings,
  ShowMenuRequest,
  AchievementStatsNumberKeys,
  IconThemesInfo,
  SoundThemeDescription,
  MenuThemeDescription,
  WMInfo,
  MenuInteractionType,
  FileIconThemeDescription,
  SoundEffect,
  CommandlineOptions,
  SystemInfo,
  VersionInfo,
  RootMenuItem,
  formatShortcutForDisplay,
  normalizeShortcut,
} from '../common';
import {
  DeepReadonly,
  Settings,
  getConfigDirectory,
  tryLoadGeneralSettingsFile,
  tryLoadMenuSettingsFile,
  loadExportedMenu,
} from './settings';
import { IPCServer, IPCCallback } from '../common/ipc';
import { getBackupFileName } from './utils/backup-file-name';
import { resolveDocumentPortalPath } from './utils/document-portal-path';
import { Notification } from './utils/notification';
import {
  parseMenuThemeFile,
  parseSoundThemeFile,
  shouldNotifyBrokenTheme,
} from './utils/safe-theme-parse';
import { UpdateChecker } from './utils/update-checker';
import { AchievementTracker } from './achievements/achievement-tracker';
import { supportsIsolatedProcesses } from './utils/shell';
import { ExportedMenuV2 } from '../common/settings-schemata/exported-menu-v2';

/**
 * Returns the index of the menu to select when Settings opens.
 *
 * The exact object is used while it is still in the list. Saving or reloading settings
 * replaces that object, so the lookup then uses the name together with the shortcut and
 * shortcut ID. If those bindings changed, it falls back to the first menu with the same
 * name. It returns zero when nothing has been opened or no name matches.
 *
 * @param menus The menus currently stored in the settings.
 * @param lastMenu The menu which was opened most recently, if any.
 * @returns The index to select.
 */
function getCurrentMenuIndex(
  menus: readonly DeepReadonly<MenuType>[],
  lastMenu?: DeepReadonly<MenuType>
): number {
  if (!lastMenu) {
    return 0;
  }

  const referenceIndex = menus.indexOf(lastMenu);
  if (referenceIndex >= 0) {
    return referenceIndex;
  }

  const bindingIndex = menus.findIndex(
    (menu) =>
      menu.root.name === lastMenu.root.name &&
      menu.shortcut === lastMenu.shortcut &&
      menu.shortcutID === lastMenu.shortcutID
  );
  if (bindingIndex >= 0) {
    return bindingIndex;
  }

  return Math.max(
    menus.findIndex((menu) => menu.root.name === lastMenu.root.name),
    0
  );
}

/**
 * This class contains the main host process logic of Kando. It is responsible for
 * creating the transparent window and for handling IPC communication with the renderer
 * process. It also creates the backend which is responsible for all low-level system
 * interaction.
 */
export class KandoApp {
  /**
   * The window is the main window of the application. It is a transparent window which
   * covers the whole screen. It is always on top and has no frame. It is used to display
   * the pie menu.
   */
  private menuWindow?: MenuWindow;
  private settingsWindow?: SettingsWindow;

  /** Set to a value > 0 if shortcuts are currently inhibited. */
  private inhibitAllShortcutsID = 0;

  /** This flag is used to determine if the bindShortcuts() method is currently running. */
  private bindingShortcuts = false;

  /**
   * Set when the settings window loaded the system icons. The backend may have found new
   * icons then (for instance of an app installed while Kando is running), so the menu
   * window reloads its system icons the next time it is shown.
   */
  private settingsWindowLoadedSystemIcons = false;

  /**
   * This is the tray icon which is displayed in the system tray. In the future it will be
   * possible to disable this icon.
   */
  private tray: Tray;

  /** This is used to track achievements. */
  public achievementTracker: AchievementTracker;

  /** This is used to check for updates. */
  private updateChecker = new UpdateChecker();

  /** This is used to manage the IPC interface for opening menus from other processes. */
  private ipcServer: IPCServer | undefined;

  /** This is used to keep track of all active IPC observers. */
  private ipcObservers: Map<number, IPCCallback> = new Map();

  /** This contains the last WMInfo which was received. */
  private lastWMInfo?: WMInfo;

  /** This will cache the icon themes. */
  private iconThemesCache?: IconThemesInfo;

  /** Flag to indicate if the app is quitting. */
  private isQuitting = false;

  /**
   * Tracks which broken theme IDs have already triggered a notification this session.
   * Cleared when the user selects a different (working) theme so the notification rearms
   * if they return to the same broken theme after switching away.
   */
  private notifiedBrokenMenuThemes = new Set<string>();
  private notifiedBrokenSoundThemes = new Set<string>();

  /**
   * Most of the initialization is done in the init() method. This constructor is only
   * used to set up the hidden menu bar as this has to be done before the Electron app is
   * ready.
   *
   * @param backend The backend which is used to interact with the system. It will not yet
   *   been initialized at this point, but it will be initialized in the init() method.
   * @param generalSettings The settings object which is used to store the general
   *   settings in the user's home directory.
   * @param menuSettings The settings object which is used to store the configured menus
   *   in the user's home directory.
   */
  constructor(
    private backend: Backend,
    private generalSettings: Settings<GeneralSettings>,
    private menuSettings: Settings<MenuSettings>
  ) {
    // On macOS, we loose the copy and paste functionality when using no menu bar. So we
    // add a hidden menu bar with some default actions. We also add a custom handler for
    // closing the window, so that we can hide the menu window instead of closing it.
    const template = [
      {
        label: 'Edit',
        submenu: [
          {
            role: 'undo',
          },
          {
            role: 'redo',
          },
          {
            role: 'cut',
          },
          {
            role: 'copy',
          },
          {
            role: 'paste',
          },
          {
            role: 'selectAll',
          },
          {
            label: 'Close',
            accelerator: process.platform === 'darwin' ? 'Cmd+W' : 'Alt+F4',
            click: () => {
              if (this.settingsWindow?.isFocused()) {
                this.settingsWindow.close();
              } else if (this.menuWindow?.isVisible()) {
                this.menuWindow.closeMenu();
              }
            },
          },
        ],
      },
    ];
    const menu = Menu.buildFromTemplate(
      template as Electron.MenuItemConstructorOptions[]
    );
    Menu.setApplicationMenu(menu);
  }

  /** This is called when the app is started. It initializes the backend and the window. */
  public async init() {
    this.backend.on('shortcutPressed', async (trigger) => {
      // The shortcut for toggling all shortcuts takes priority over the menu shortcuts.
      if (trigger === this.getToggleShortcutsShortcut()) {
        await this.toggleShortcutInhibition();
        return;
      }

      this.showMenu({ trigger });

      // We use the opportunity to check for updates. If an update is available, we show
      // a notification to the user. This notification is only shown once per session.
      this.updateChecker.checkForUpdates();
    });

    // We ensure that there is always a menu available. If the user deletes all menus,
    // we create a new example menu when Kando is started the next time.
    if (this.menuSettings.get('menus').length === 0) {
      this.menuSettings.set({
        menus: [this.createExampleMenu()],
      });
    }

    // When the settings change, we need to rebind the shortcuts and update the tray menu.
    // This is also safe while a menu is shown, as the backend keeps the currently
    // inhibited shortcuts unbound.
    this.menuSettings.onChange('menus', async () => {
      await this.bindShortcuts();
      this.updateTrayMenu();
    });

    // The shortcut for toggling all shortcuts is bound together with the menu shortcuts.
    // So we need to rebind the shortcuts if it changes.
    this.generalSettings.onChange('toggleShortcutsShortcut', async () => {
      await this.bindShortcuts();
    });

    // Update the tray icon if the tray icon flavor changes.
    this.generalSettings.onChange('trayIconFlavor', () => {
      this.updateTrayMenu(true);
    });

    // We set the Activation Policy to Accessory so that Kando doesn't show in dock
    // or the CMD Tab App Switcher. This is only for MacOS.
    if (process.platform === 'darwin') {
      app.setActivationPolicy('accessory');
    }

    // Create the IPC server for opening menus from other applications or our own settings
    // renderer. If this fails, IPC is disabled and the user is notified. All other
    // features keep working.
    await this.initIPCServer();

    // Initialize the common IPC communication to the renderer process. This will be
    // available in both the menu window and the settings window.
    this.initCommonRendererAPI();

    // Create and load the main window if it does not exist yet.
    if (!this.generalSettings.get('lazyInitialization')) {
      await this.createMenuWindow();
    }

    // Bind the shortcuts for all menus.
    await this.bindShortcuts();

    // Add a tray icon to the system tray. This icon can be used to open the pie menu
    // and to quit the application.
    this.updateTrayMenu();

    // Show a notification if a new version of Kando is available.
    this.updateChecker.enabled = this.generalSettings.get('enableVersionCheck');

    this.generalSettings.onChange('enableVersionCheck', (newValue) => {
      this.updateChecker.enabled = newValue;
    });

    this.updateChecker.on('update-available', () => {
      Notification.show({
        title: i18next.t('main.new-version-notification-header'),
        message: i18next.t('main.new-version-notification-body', {
          link: 'https://github.com/kando-menu/kando/releases',
          interpolation: { escapeValue: false },
        }),
        onClick: () => {
          shell.openExternal('https://github.com/kando-menu/kando/releases');
        },
      });
    });

    // Initialize the achievement tracker.
    this.achievementTracker = new AchievementTracker(this.generalSettings);

    this.achievementTracker.on('completed', (achievement) => {
      if (this.generalSettings.get('enableAchievementNotifications')) {
        Notification.show({
          title: i18next.t('achievements.completed-title'),
          message: achievement.name,
          onClick: () => {
            this.showSettings();
            this.settingsWindow.onWindowLoaded.then(() => {
              this.settingsWindow.webContents.send(
                'settings-window.show-achievements-dialog'
              );
            });
          },
        });
      }
    });

    this.achievementTracker.on('progress-changed', () => {
      this.settingsWindow?.webContents.send(
        'settings-window.level-progress-changed',
        this.achievementTracker.getProgress()
      );
    });
  }

  /** This is called when the app is closed. It will unbind all shortcuts. */
  public async quit() {
    this.isQuitting = true;

    this.menuWindow?.destroy();
    this.settingsWindow?.saveState();
    this.settingsWindow?.destroy();

    if (this.backend != null) {
      await this.backend.deinit();
    }

    this.generalSettings.close();
    this.menuSettings.close();
    this.ipcServer?.close();
  }

  /**
   * Performs actions based on the given command line arguments. It returns true if a
   * option was passed that was handled by the app.
   *
   * @param options The command line options passed to the app.
   * @returns True if a command line option was handled by the app.
   */
  public handleCommandLine(options: CommandlineOptions) {
    if (options.menu) {
      this.showMenu({ name: options.menu });
      return true;
    }

    if (options.trigger) {
      this.showMenu({ trigger: options.trigger });
      return true;
    }

    if (options.settings) {
      this.showSettings();
      return true;
    }

    if (options.reloadMenuTheme) {
      this.reloadMenuTheme();
      return true;
    }

    if (options.reloadSoundTheme) {
      this.reloadSoundTheme();
      return true;
    }

    if (options.reloadIconThemes) {
      this.reloadIconThemes();
      return true;
    }

    if (options.closeMenu) {
      this.menuWindow?.closeMenu();
      return true;
    }

    return false;
  }

  /**
   * Allow access to the general settings object.
   *
   * @returns The general settings object.
   */
  public getGeneralSettings() {
    return this.generalSettings;
  }

  /**
   * Allow access to the menu settings object.
   *
   * @returns The menu settings object.
   */
  public getMenuSettings() {
    return this.menuSettings;
  }

  /**
   * Allow access to the backend object.
   *
   * @returns The backend object.
   */
  public getBackend() {
    return this.backend;
  }

  /** Allow access to the menu window. */
  public getMenuWindow() {
    return this.menuWindow;
  }

  /**
   * Allow access to the last WMInfo object.
   *
   * @returns The last WMInfo object.
   */
  public getLastWMInfo() {
    return this.lastWMInfo;
  }

  /** @returns True if the settings dialog is currently visible. */
  public isSettingsDialogVisible() {
    return this.settingsWindow?.isVisible();
  }

  /**
   * This is usually called when the user presses the shortcut. However, it can also be
   * called for other reasons, e.g. when the user runs the app a second time. It will get
   * the current window and pointer position and send them to the renderer process.
   *
   * @param request Required information to select correct menu.
   */
  public async showMenu(request: ShowMenuRequest) {
    // Create and load the main window if it does not exist yet.
    if (!this.menuWindow) {
      await this.createMenuWindow();
    }

    const [wmInfo, systemIconThemeChanged] = await Promise.all([
      this.backend.getWMInfo(),
      this.backend.systemIconsChanged(),
    ]);

    const systemIconsChanged =
      systemIconThemeChanged || this.settingsWindowLoadedSystemIcons;
    this.settingsWindowLoadedSystemIcons = false;

    // If a menu is already shown, we do not need the window information from the backend
    // as now Kando will be in focus. We use the old information instead.
    if (this.lastWMInfo && this.menuWindow.isVisible()) {
      this.lastWMInfo = {
        ...wmInfo,
        appName: this.lastWMInfo.appName,
        windowName: this.lastWMInfo.windowName,
      };
    } else {
      this.lastWMInfo = wmInfo;
    }

    try {
      await this.menuWindow.showMenu(request, this.lastWMInfo, systemIconsChanged);
    } catch (error) {
      Notification.show({
        title: 'Failed to show menu',
        message: error instanceof Error ? error.message : error,
        type: 'error',
      });
    }
  }

  /**
   * This is called when the user wants to open the settings. This can be either triggered
   * by the tray icon or by running a second instance of the app. We send the name of the
   * current application and window to the renderer. It will be used as an example in the
   * condition picker of the settings.
   */
  public showSettings() {
    // Focus the settings window if it is already open.
    if (this.settingsWindow) {
      if (this.settingsWindow.isMinimized()) {
        this.settingsWindow.restore();
      } else {
        this.settingsWindow.focus();
      }
      return;
    }

    // On macOS, revealing an auto-hidden menu bar activates the app which owns it. Accessory
    // apps have no menu bar, so the settings window would be sent behind the previous app.
    // Hence, we become a regular app as long as the settings window is open.
    if (process.platform === 'darwin') {
      app.setActivationPolicy('regular');
    }

    this.settingsWindow = new SettingsWindow(this.backend, this.generalSettings);

    // Reset the member variable when the window is closed.
    this.settingsWindow.on('closed', () => {
      this.settingsWindow = undefined;

      if (process.platform === 'darwin') {
        app.setActivationPolicy('accessory');
      }
    });

    this.achievementTracker.incrementStat('settingsOpened');
  }

  /**
   * This is called when the --reload-menu-theme command line option is passed or when the
   * respective button in the settings is pressed.
   */
  public reloadMenuTheme() {
    this.menuWindow?.webContents.send('menu-window.reload-menu-theme');
  }

  /**
   * This is called when the --reload-sound-theme command line option is passed or when
   * the respective button in the settings is pressed.
   */
  public reloadSoundTheme() {
    this.menuWindow?.webContents.send('menu-window.reload-sound-theme');
  }

  /**
   * This is called when the --reload-icon-themes command line option is passed or when
   * the respective button in the settings is pressed.
   */
  public async reloadIconThemes() {
    delete this.iconThemesCache;

    this.menuWindow?.webContents.send('menu-window.reload-icon-themes');
    this.settingsWindow?.webContents.send('settings-window.reload-icon-themes');
  }

  /**
   * Creates and starts the IPC server. If this fails (for instance because the discovery
   * file cannot be written), IPC is disabled and the user is notified. Everything else
   * keeps working.
   */
  private async initIPCServer() {
    const server = new IPCServer(app.getPath('userData'));

    try {
      await server.init();
    } catch (error) {
      this.ipcServer = undefined;
      Notification.show({
        title: i18next.t('main.ipc-disabled-notification-header'),
        message: i18next.t('main.ipc-disabled-notification-body'),
        type: 'error',
      });
      console.error('IPC is disabled:', (error as Error).message);
      return;
    }

    this.ipcServer = server;

    // When a menu is requested via IPC, we show it.
    server.on('show-menu', (name) => {
      this.showMenu({ name });
    });

    // When a custom-menu is requested via IPC, we show it.
    server.on('show-custom-menu', (menuItem) => {
      const menu: MenuType = {
        root: menuItem,
        shortcut: '',
        shortcutID: '',
        useFixedPosition: false,
        fixedMenuPosition: { x: 0.5, y: 0.5 },
        anchored: false,
        hoverMode: false,
        tags: [],
      };
      this.showMenu({ menu });
    });

    // When a IPC client registers as observer, we store it.
    server.on('start-observing', (observerID, callback) => {
      this.ipcObservers.set(observerID, callback);
    });

    // When a IPC client stops observing, we remove it from the list.
    server.on('stop-observing', (observerID) => {
      this.ipcObservers.delete(observerID);
    });
  }

  /**
   * Creates the menu window and initializes its event handlers. Whenever an interaction
   * with the menu happens, the respective callbacks of all registered IPC observers will
   * be called. IPC observers can be registered by other processes via websockets.
   */
  private async createMenuWindow() {
    this.menuWindow = new MenuWindow(
      this,
      (interaction: MenuInteractionType, path: number[]) => {
        for (const observer of this.ipcObservers.values()) {
          observer(interaction, path);
        }
      }
    );

    await this.menuWindow.load();

    // Make sure that closing the menu window just hides it instead of actually closing it.
    this.menuWindow.on('close', (event) => {
      if (!this.isQuitting) {
        event.preventDefault();
        this.menuWindow.closeMenu();
      }
    });
  }

  /**
   * Setup IPC communication with the renderer process. See ../renderer/preload.ts for
   * more information on the exposed functionality.
   */
  private initCommonRendererAPI() {
    // Allow the renderer to retrieve information about the backend.
    ipcMain.handle('settings-window.get-backend-info', () => {
      return this.backend.getBackendInfo();
    });

    // Allow the renderer to retrieve information about the current app version.
    ipcMain.handle('settings-window.get-version', () => {
      return {
        kandoVersion: app.getVersion(),
        electronVersion: process.versions.electron,
        chromeVersion: process.versions.chrome,
        nodeVersion: process.versions.node,
      } as VersionInfo;
    });

    // Allow the renderer to retrieve information about the current window manager state.
    ipcMain.handle('settings-window.get-wm-info', () => {
      return this.backend.getWMInfo();
    });

    // Allow the renderer to retrieve information about the current system.
    ipcMain.handle('settings-window.get-system-info', () => {
      return {
        supportsIsolatedProcesses: supportsIsolatedProcesses(),
      } as SystemInfo;
    });

    // Allow the renderer to restore and persist the widths of its resizable sidebars.
    ipcMain.handle('settings-window.get-sidebar-widths', () => {
      return this.settingsWindow?.getSidebarWidths() ?? {};
    });

    ipcMain.on(
      'settings-window.set-sidebar-width',
      (event, position: unknown, width: unknown) => {
        if ((position === 'left' || position === 'right') && typeof width === 'number') {
          this.settingsWindow?.setSidebarWidth(position, width);
        }
      }
    );

    ipcMain.handle('settings-window.get-current-menu', () =>
      getCurrentMenuIndex(this.menuSettings.get('menus'), this.menuWindow?.lastMenu)
    );

    // Allow the renderer to retrieve the path to the config directory.
    ipcMain.handle('settings-window.get-config-directory', () => {
      return getConfigDirectory();
    });

    // Allow the renderer to retrieve the path to the menu themes directory.
    ipcMain.handle('settings-window.get-menu-themes-directory', () => {
      return path.join(getConfigDirectory(), 'menu-themes');
    });

    // Allow the renderer to retrieve all available menu themes.
    ipcMain.handle('settings-window.get-all-menu-themes', async () => {
      const themes = await this.listSubdirectories([
        path.join(getConfigDirectory(), 'menu-themes'),
        path.join(__dirname, '../renderer/assets/menu-themes'),
      ]);

      // Load all descriptions in parallel; broken themes resolve with loadFailed: true
      // and are excluded from the list.
      const results = await Promise.all(
        themes.map((theme) => this.loadMenuThemeDescription(theme))
      );
      const descriptions = results.filter(
        (d): d is MenuThemeDescription => !d.loadFailed
      );

      // Sort by the name property of the description.
      return descriptions.sort((a, b) => a.name.localeCompare(b.name));
    });

    // Allow the renderer to retrieve all presets for a given menu theme.
    ipcMain.handle(
      'settings-window.get-menu-theme-presets',
      async (event, themeId: string) => {
        try {
          // Load presets from both user directory and assets directory
          const userPresetsDirectory = this.getUserThemePresetsDirectory(themeId);
          const assetsPresetsDirectory = path.join(
            __dirname,
            `../renderer/assets/menu-themes/${themeId}/presets`
          );

          const userPresets = await this.loadPresetsFromDirectory(userPresetsDirectory);
          const assetsPresets =
            await this.loadPresetsFromDirectory(assetsPresetsDirectory);

          // Combine presets, giving priority to user presets (they can override built-in ones)
          // Create a map with asset presets first
          const presetsMap = new Map<
            string,
            { name: string; colors: Record<string, string> }
          >();

          // Add asset presets first
          for (const preset of assetsPresets) {
            presetsMap.set(preset.name, preset);
          }

          // Add user presets (overwrite assets if same name)
          for (const preset of userPresets) {
            presetsMap.set(preset.name, preset);
          }

          return Array.from(presetsMap.values());
        } catch (error) {
          console.error('Failed to load presets:', error);
          return [];
        }
      }
    );

    // Allow the renderer to export the current menu theme colors as a preset.
    ipcMain.handle(
      'settings-window.export-menu-theme-preset',
      async (
        event,
        themeId: string,
        colors: Record<string, string>,
        presetName: string
      ) => {
        try {
          const presetsDirectory = this.getUserThemePresetsDirectory(themeId);

          // Create the presets directory if it doesn't exist.
          if (!fs.existsSync(presetsDirectory)) {
            fs.mkdirSync(presetsDirectory, { recursive: true });
          }

          // Validate preset name (only allow letters, numbers, hyphens, underscores, and spaces)
          if (!/^[a-zA-Z0-9_\-\s]+$/.test(presetName)) {
            throw new Error(
              'Invalid preset name. Only letters, numbers, hyphens, underscores, and spaces are allowed.'
            );
          }

          // Save the preset file
          const presetFilePath = path.join(presetsDirectory, `${presetName}.json`);
          const presetData = { colors };
          fs.writeFileSync(presetFilePath, JSON.stringify(presetData, null, 2), {
            encoding: 'utf8',
          });

          // Reload the presets in the renderer.
          this.settingsWindow.webContents.send('settings-window.presets-changed');
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : 'Failed to export preset';
          console.error('Failed to export preset:', error);

          // Show error dialog with localized title and message
          dialog.showMessageBox(this.settingsWindow, {
            type: 'error',
            title: i18next.t('settings.menu-themes-dialog.save-preset-error-title'),
            message: i18next.t('settings.menu-themes-dialog.save-preset-error-message', {
              error: errorMessage,
            }),
          });
        }
      }
    );

    // Allow the renderer to open the presets directory for a given menu theme.
    ipcMain.on(
      'settings-window.open-menu-theme-presets-directory',
      async (event, themeId: string) => {
        try {
          const presetsDirectory = this.getUserThemePresetsDirectory(themeId);

          // Create the presets directory if it doesn't exist.
          if (!fs.existsSync(presetsDirectory)) {
            fs.mkdirSync(presetsDirectory, { recursive: true });
          }

          // Open the presets directory in the file manager.
          shell.openPath(presetsDirectory);
        } catch (error) {
          console.error('Failed to open presets directory:', error);
        }
      }
    );

    // Allow the renderer to retrieve all available sound themes.
    ipcMain.handle('settings-window.get-all-sound-themes', async () => {
      const themes = await this.listSubdirectories([
        path.join(getConfigDirectory(), 'sound-themes'),
        path.join(__dirname, '../renderer/assets/sound-themes'),
      ]);

      // Load all descriptions in parallel.
      let descriptions = await Promise.all(
        themes.map((theme) => this.loadSoundThemeDescription(theme))
      );

      // Filter out the placeholder for the 'none' theme, but keep themes which failed to
      // load so that the renderer can show a warning about them.
      descriptions = descriptions.filter((desc) => desc.id !== 'none');

      // Sort by the name property of the description.
      return descriptions.sort((a, b) => a.name.localeCompare(b.name));
    });

    // Allow the renderer to retrieve all installed applications.
    ipcMain.handle('settings-window.get-installed-apps', () => {
      return this.backend.getInstalledApps();
    });

    // Allow the renderer to retrieve the current level progress.
    ipcMain.handle('settings-window.get-level-progress', () => {
      return this.achievementTracker.getProgress();
    });

    // This will be called when the completed achievements are viewed in the settings.
    ipcMain.on('settings-window.mark-achievements-as-viewed', () => {
      this.achievementTracker.onAchievementsViewed();
    });

    // This will be called when the achievements and level progress should be reset. We
    // will show a confirmation dialog before doing this.
    ipcMain.on('settings-window.reset-level-progress', async () => {
      const response = await dialog.showMessageBox(this.settingsWindow, {
        type: 'warning',
        buttons: [
          i18next.t('settings.cancel'),
          i18next.t('settings.achievements-dialog.reset-button'),
        ],
        title: i18next.t('settings.achievements-dialog.reset-confirmation-title'),
        message: i18next.t('settings.achievements-dialog.reset-confirmation-message'),
      });

      if (response.response === 0) {
        return;
      }

      this.achievementTracker.resetProgress();
    });

    // Allow the renderer to open a specific menu. This is used for previewing menus.
    ipcMain.on('settings-window.open-menu', (event, index: number) => {
      this.showMenu({ menu: this.menuSettings.get('menus')[index] as MenuType });
    });

    // Show the web developer tools if requested.
    ipcMain.on(
      'settings-window.show-dev-tools',
      (event, forWindow: 'menu-window' | 'settings-window') => {
        if (forWindow === 'menu-window') {
          this.menuWindow?.webContents.openDevTools({
            mode: 'undocked',
            title: 'Menu-Window Inspector',
          });
        }
        if (forWindow === 'settings-window') {
          this.settingsWindow.webContents.openDevTools({
            mode: 'detach',
            title: 'Settings-Window Inspector',
          });
        }
      }
    );

    // Reload the current menu theme if requested.
    ipcMain.on('settings-window.reload-menu-theme', async () => {
      this.reloadMenuTheme();
    });

    // Reload the current sound theme if requested.
    ipcMain.on('settings-window.reload-sound-theme', async () => {
      this.reloadSoundTheme();
    });

    // Reload the current icon themes if requested.
    ipcMain.on('settings-window.reload-icon-themes', async () => {
      this.reloadIconThemes();
    });

    // Allow showing open-file dialogs.
    ipcMain.handle('settings-window.open-file-picker', async (event, config) => {
      const result = await dialog.showOpenDialog(this.settingsWindow, config);
      const [filePath] = result.filePaths;
      if (result.canceled || !filePath) {
        return '';
      }

      return process.platform === 'linux'
        ? resolveDocumentPortalPath(filePath)
        : filePath;
    });

    // Allow creating backups of the general settings.
    ipcMain.on('settings-window.backup-general-settings', async () => {
      const result = await dialog.showSaveDialog(this.settingsWindow, {
        defaultPath: path.join(
          this.settingsWindow.getBackupDirectory(),
          getBackupFileName('general-settings-backup')
        ),
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });

      if (result.filePath != '') {
        fs.copyFileSync(this.generalSettings.filePath, result.filePath);
        this.achievementTracker.incrementStat('settingsBackedUp');

        const hostPath = await resolveDocumentPortalPath(result.filePath);
        this.settingsWindow?.setBackupDirectory(path.dirname(hostPath));
      }
    });

    // Allow creating backups of the menu settings.
    ipcMain.on('settings-window.backup-menu-settings', async () => {
      const result = await dialog.showSaveDialog(this.settingsWindow, {
        defaultPath: path.join(
          this.settingsWindow.getBackupDirectory(),
          getBackupFileName('menu-settings-backup')
        ),
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });

      if (result.filePath != '') {
        fs.copyFileSync(this.menuSettings.filePath, result.filePath);
        this.achievementTracker.incrementStat('settingsBackedUp');

        const hostPath = await resolveDocumentPortalPath(result.filePath);
        this.settingsWindow?.setBackupDirectory(path.dirname(hostPath));
      }
    });

    // Allow restoring the general settings from a backup. We show a warning that this
    // will overwrite the current settings.
    ipcMain.on('settings-window.restore-general-settings', async () => {
      const response = await dialog.showMessageBox(this.settingsWindow, {
        type: 'warning',
        buttons: [i18next.t('settings.cancel'), i18next.t('settings.restore-backup')],
        title: i18next.t('settings.restore-general-settings-warning-title'),
        message: i18next.t('settings.restore-general-settings-warning-message'),
      });

      if (response.response === 0) {
        return;
      }

      const result = await dialog.showOpenDialog(this.settingsWindow, {
        defaultPath: this.settingsWindow.getBackupDirectory(),
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });

      if (!result.canceled) {
        let settings: GeneralSettings;
        try {
          settings = tryLoadGeneralSettingsFile(result.filePaths[0]);
        } catch (error) {
          dialog.showMessageBox(this.settingsWindow, {
            type: 'error',
            title: i18next.t('settings.restore-general-settings-error-title'),
            message: error instanceof Error ? error.message : String(error),
          });

          return;
        }

        // Apply the restored settings via the Settings instance instead of copying the
        // backup file over the settings file on disk.
        this.generalSettings.set(settings);
        this.achievementTracker.incrementStat('settingsRestored');

        dialog.showMessageBox(this.settingsWindow, {
          type: 'info',
          title: i18next.t('settings.restore-general-settings-success-title'),
          message: i18next.t('settings.restore-general-settings-success-message'),
        });
      }
    });

    // Allow restoring the menu configuration from a backup. We show a warning that this
    // will overwrite the current menus.
    ipcMain.on('settings-window.restore-menu-settings', async () => {
      const response = await dialog.showMessageBox(this.settingsWindow, {
        type: 'warning',
        buttons: [i18next.t('settings.cancel'), i18next.t('settings.restore-backup')],
        title: i18next.t('settings.restore-menu-settings-warning-title'),
        message: i18next.t('settings.restore-menu-settings-warning-message'),
      });

      if (response.response === 0) {
        return;
      }

      const result = await dialog.showOpenDialog(this.settingsWindow, {
        defaultPath: this.settingsWindow.getBackupDirectory(),
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });

      if (!result.canceled) {
        let settings: MenuSettings;
        try {
          settings = tryLoadMenuSettingsFile(result.filePaths[0]);
        } catch (error) {
          dialog.showMessageBox(this.settingsWindow, {
            type: 'error',
            title: i18next.t('settings.restore-menu-settings-error-title'),
            message: error instanceof Error ? error.message : String(error),
          });

          return;
        }

        // Apply the restored settings via the Settings instance instead of copying the
        // backup file over the settings file on disk.
        this.menuSettings.set(settings);
        this.achievementTracker.incrementStat('settingsRestored');

        dialog.showMessageBox(this.settingsWindow, {
          type: 'info',
          title: i18next.t('settings.restore-menu-settings-success-title'),
          message: i18next.t('settings.restore-menu-settings-success-message'),
        });
      }
    });

    // Print a message to the console of the host process.
    ipcMain.on('common.log', (event, message) => {
      console.log(message);
    });

    // We also allow getting the entire general settings object.
    ipcMain.handle('common.general-settings-get', () => this.generalSettings.get());

    // When there comes a general-settings-set event from the renderer, we do not want to
    // trigger the general-settings-changed event in the settings window again. This is
    // because the renderer already knows about the change. We have to send the change to
    // the menu window, though.
    let ignoreNextGeneralSettingsChange = false;

    // Allow the renderer to alter the settings.
    ipcMain.on('common.general-settings-set', (event, settings) => {
      ignoreNextGeneralSettingsChange = true;
      try {
        this.generalSettings.set(settings);
      } finally {
        // set() emits onAnyChange synchronously, but only if something actually
        // changed. Reset the flag here as well so it doesn't get stuck at true (and
        // swallow a later, unrelated change) if this call was a no-op.
        ignoreNextGeneralSettingsChange = false;
      }
    });

    // Tell the renderers when the general settings change.
    this.generalSettings.onAnyChange((newSettings, oldSettings) => {
      this.menuWindow?.webContents.send(
        'common.general-settings-changed',
        newSettings,
        oldSettings
      );

      if (ignoreNextGeneralSettingsChange) {
        return;
      }

      this.settingsWindow?.webContents.send(
        'common.general-settings-changed',
        newSettings,
        oldSettings
      );
    });

    // Allow the renderer to retrieve the settings.
    ipcMain.handle('common.menu-settings-get', () => this.menuSettings.get());

    // When there comes a menu-settings-set event from the renderer, we do not want to
    // trigger the menu-settings-changed event in the settings window again. This is
    // because the renderer already knows about the change. We have to send the change to
    // the menu window, though.
    let ignoreNextMenuSettingsChange = false;

    // Allow the renderer to alter the menu settings.
    ipcMain.on('common.menu-settings-set', (event, settings) => {
      ignoreNextMenuSettingsChange = true;
      try {
        this.menuSettings.set(settings);
      } finally {
        // set() emits onAnyChange synchronously, but only if something actually
        // changed. Reset the flag here as well so it doesn't get stuck at true (and
        // swallow a later, unrelated change) if this call was a no-op.
        ignoreNextMenuSettingsChange = false;
      }
    });

    // Tell the renderers when the menu settings change.
    this.menuSettings.onAnyChange((newSettings, oldSettings) => {
      if (newSettings.menus.length === 0) {
        this.achievementTracker.incrementStat('deletedAllMenus');
      }

      this.menuWindow?.webContents.send(
        'common.menu-settings-changed',
        newSettings,
        oldSettings
      );

      if (ignoreNextMenuSettingsChange) {
        return;
      }

      this.settingsWindow?.webContents.send(
        'common.menu-settings-changed',
        newSettings,
        oldSettings
      );
    });

    // Export a single menu to a JSON file. If no filePath is provided, show a save
    // dialog.
    ipcMain.handle('settings-window.export-menu', async (event, menuIndex: number) => {
      const settings = this.menuSettings.get();

      if (menuIndex < 0 || menuIndex >= settings.menus.length) {
        console.error('Failed to export menu: Invalid menu index.');
        return false;
      }

      const menu = settings.menus[menuIndex];
      const menuData: ExportedMenuV2 = {
        version: settings.version,
        menu: menu as MenuType,
      };

      try {
        const result = await dialog.showSaveDialog(this.settingsWindow, {
          defaultPath: `${menu.root.name}.json`,
          filters: [{ name: 'JSON', extensions: ['json'] }],
        });

        if (result.canceled || !result.filePath) {
          return false;
        }

        fs.writeFileSync(result.filePath, JSON.stringify(menuData, null, 2), 'utf-8');
        return true;
      } catch (error) {
        console.error('Failed to export menu:', error);
        await dialog.showMessageBox(this.settingsWindow, {
          type: 'error',
          title: i18next.t('settings.export-menu-error-title', 'Failed to export menu'),
          message: 'Failed to export menu.',
          detail: error instanceof Error ? error.message : String(error),
        });
        return false;
      }
    });

    // Import a menu from a JSON file
    ipcMain.handle('settings-window.import-menu', async () => {
      const result = await dialog.showOpenDialog(this.settingsWindow, {
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });

      if (result.canceled || !result.filePaths[0]) {
        return false;
      }

      try {
        const content = fsExtra.readJsonSync(result.filePaths[0], 'utf-8');

        // Validates the exported file (migrating pre-3.0 formats if necessary) and
        // applies defaults (like centered/anchored/hoverMode and shortcut fields).
        const validatedMenu = loadExportedMenu(content);

        // Add the menu to the settings
        const settings = this.menuSettings.get();
        const newMenus = [...settings.menus, validatedMenu];

        // Update the settings
        this.menuSettings.set({ menus: newMenus as Partial<MenuSettings>['menus'] });

        return true;
      } catch (error) {
        console.error('Error importing menu:', error);

        let detail = error instanceof Error ? error.message : String(error);

        // If this is a schema/validation error, try to extract useful messages.
        if (
          error &&
          (
            error as unknown as {
              issues?: { path?: (string | number)[]; message: string }[];
            }
          ).issues
        ) {
          const issues = (
            error as unknown as {
              issues: { path?: (string | number)[]; message: string }[];
            }
          ).issues;
          detail = issues
            .map((issue) => `${issue.path?.join('.') || '<root>'}: ${issue.message}`)
            .join('\n');
        }

        await dialog.showMessageBox(this.settingsWindow, {
          type: 'error',
          title: i18next.t('settings.import-menu-error-title'),
          message: i18next.t('settings.import-menu-error-message'),
          detail,
        });

        return false;
      }
    });

    // Allow the renderer to retrieve the i18next locales.
    ipcMain.handle('common.get-locales', () => {
      return {
        current: i18next.language,
        data: i18next.store.data,
        fallbackLng: i18next.options.fallbackLng,
      };
    });

    // Allow the renderer to retrieve all icons of all file icon themes.
    ipcMain.handle('common.get-icon-themes', async () => {
      if (this.iconThemesCache) {
        return this.iconThemesCache;
      }

      const themes = await this.listSubdirectories([
        path.join(getConfigDirectory(), 'icon-themes'),
        path.join(__dirname, '../renderer/assets/icon-themes'),
      ]);

      const fileIconThemes: FileIconThemeDescription[] = [];

      await Promise.all(
        themes.map(async (theme) => {
          const directory = await this.findIconThemePath(theme);
          const icons = await this.listIconsRecursively(directory);

          fileIconThemes.push({
            name: theme,
            directory,
            icons,
          });
        })
      );

      this.iconThemesCache = {
        userIconDirectory: path.join(getConfigDirectory(), 'icon-themes'),
        fileIconThemes,
      };

      return this.iconThemesCache;
    });

    // Allow the renderer to retrieve the description of the current menu theme. We also
    // return the path to the CSS file of the theme, so that the renderer can load it.
    ipcMain.handle('common.get-menu-theme', async () => {
      const useDarkVariant =
        this.generalSettings.get('enableDarkModeForMenuThemes') &&
        nativeTheme.shouldUseDarkColors;
      const themeId = this.generalSettings.get(
        useDarkVariant ? 'darkMenuTheme' : 'menuTheme'
      );
      let description = await this.loadMenuThemeDescription(themeId);

      if (description?.loadFailed) {
        if (shouldNotifyBrokenTheme(themeId, this.notifiedBrokenMenuThemes)) {
          Notification.show({
            title: 'Failed to load menu theme',
            message: `The menu theme "${themeId}" could not be loaded. Falling back to the default theme.`,
            type: 'error',
          });
        }
        description = await this.loadMenuThemeDescription('default');
      } else {
        // Theme loaded successfully – rearm notifications if the theme changed.
        this.notifiedBrokenMenuThemes.clear();
      }

      return description;
    });

    // Allow the renderer to retrieve the current menu theme override colors. We return
    // the colors for the current theme and for the dark theme if the user enabled dark
    // mode for menu themes and if the system is currently in dark mode.
    ipcMain.handle('common.get-current-menu-theme-colors', async () => {
      const useDarkVariant =
        this.generalSettings.get('enableDarkModeForMenuThemes') &&
        nativeTheme.shouldUseDarkColors;

      const theme = this.generalSettings.get(
        useDarkVariant ? 'darkMenuTheme' : 'menuTheme'
      );
      const colorOverrides = this.generalSettings.get(
        useDarkVariant ? 'darkMenuThemeColors' : 'menuThemeColors'
      );

      return colorOverrides[theme] || {};
    });

    // Allow the renderer to retrieve the current system theme.
    ipcMain.handle('common.get-is-dark-mode', () => {
      return nativeTheme.shouldUseDarkColors;
    });

    // Allow the renderer to be notified when the system theme changes.
    let darkMode = nativeTheme.shouldUseDarkColors;
    nativeTheme.on('updated', () => {
      if (darkMode !== nativeTheme.shouldUseDarkColors) {
        darkMode = nativeTheme.shouldUseDarkColors;
        this.menuWindow?.webContents.send('common.dark-mode-changed', darkMode);
        this.settingsWindow?.webContents.send('common.dark-mode-changed', darkMode);
      }
    });

    // Allow the renderer to retrieve the description of the current sound theme.
    ipcMain.handle('common.get-sound-theme', async () => {
      const themeId = this.generalSettings.get('soundTheme');
      const description = await this.loadSoundThemeDescription(themeId);

      if (description.loadFailed && description.id !== 'none') {
        if (shouldNotifyBrokenTheme(themeId, this.notifiedBrokenSoundThemes)) {
          Notification.show({
            title: 'Failed to load sound theme',
            message: `The sound theme "${themeId}" could not be loaded. Please check its theme.json5 file.`,
            type: 'error',
          });
        }
      } else {
        // Theme loaded successfully – rearm notifications if the theme changed.
        this.notifiedBrokenSoundThemes.clear();
      }

      return description;
    });

    // Allow the renderer to retrieve all system icons.
    ipcMain.handle('common.get-system-icons', async (event) => {
      if (event.sender === this.settingsWindow?.webContents) {
        this.settingsWindowLoadedSystemIcons = true;
      }
      return this.backend.getSystemIcons();
    });

    // Allow the renderer to list and load SF Symbols. The list is empty if we are not on
    // macOS.
    ipcMain.handle('common.get-sf-symbols', () => this.backend.getSFSymbols());
    ipcMain.handle('common.get-sf-symbol', (event, name: string) =>
      this.backend.getSFSymbol(name)
    );

    // Allow the renderer to create a new menu item for a file that was dropped onto the
    // menu editor.
    ipcMain.handle(
      'common.create-menu-item-for-file',
      async (event, name: string, path: string) => {
        return this.backend.createItemForDroppedFile(name, path);
      }
    );

    // Allow the renderer to increment achievement statistics.
    ipcMain.on(
      'common.increment-achievement-stats',
      (event, keys: AchievementStatsNumberKeys[]) => {
        this.achievementTracker.incrementStats(keys);
      }
    );
  }

  /**
   * This updates the menu of the tray icon. It is called when the settings change or when
   * the tray icon flavor changes.
   */
  private updateTrayMenu(flavorChanged = false) {
    // If the flavor of the tray icon has changed, we have to destroy the old tray icon
    // and create a new one.
    if (flavorChanged) {
      this.tray?.destroy();
      this.tray = null;
    }

    // If the tray icon flavor is set to 'none', we do not show a tray icon.
    let flavor = this.generalSettings.get('trayIconFlavor');
    if (flavor === 'none') {
      return;
    }

    // The tray icons are not bundled via webpack, as the different resolutions for HiDPI
    // displays on macOS or the flavors on Linux and Windows are loaded at runtime.
    // Instead, the tray icons are copied to the assets directory during the build
    // process. See webpack.plugins.ts for more information.
    if (!this.tray) {
      if (os.platform() === 'darwin') {
        this.tray = new Tray(path.join(__dirname, '../renderer/assets/trayTemplate.png'));
      } else {
        if (
          flavor !== 'light' &&
          flavor !== 'dark' &&
          flavor !== 'color' &&
          flavor !== 'black' &&
          flavor !== 'white'
        ) {
          console.warn(`Unknown tray icon flavor: '${flavor}'. Using 'color' instead.`);
          flavor = 'color';
        }

        let iconPath;

        switch (flavor) {
          case 'light':
            iconPath = path.join(__dirname, require('../../assets/icons/trayLight.png'));
            break;
          case 'dark':
            iconPath = path.join(__dirname, require('../../assets/icons/trayDark.png'));
            break;
          case 'color':
            iconPath = path.join(__dirname, require('../../assets/icons/trayColor.png'));
            break;
          case 'black':
            iconPath = path.join(__dirname, require('../../assets/icons/trayBlack.png'));
            break;
          case 'white':
            iconPath = path.join(__dirname, require('../../assets/icons/trayWhite.png'));
            break;
        }

        this.tray = new Tray(iconPath);
      }

      this.tray.setToolTip('Kando');
    }

    const template: Array<Electron.MenuItemConstructorOptions> = [];

    // Add an entry for each menu.
    for (const menu of this.menuSettings.get('menus')) {
      const supportsShortcuts = this.backend.getBackendInfo().supportsShortcuts;
      const shortcut = supportsShortcuts
        ? formatShortcutForDisplay(menu.shortcut, process.platform === 'darwin')
        : menu.shortcutID;
      const trigger = shortcut || i18next.t('settings.not-bound');
      template.push({
        label: `${menu.root.name} (${trigger})`,
        click: () => {
          this.showMenu({ name: menu.root.name });

          // We use the opportunity to check for updates. If an update is available, we show
          // a notification to the user. This notification is only shown once per app start.
          this.updateChecker.checkForUpdates();
        },
      });
    }

    template.push({ type: 'separator' });

    // Add an entry to show the settings.
    template.push({
      label: i18next.t('main.show-settings'),
      click: () => this.showSettings(),
    });

    // Add an entry to pause or unpause the shortcuts. The same can be done with the
    // shortcut for toggling all shortcuts, so both share the same logic.
    template.push({
      label: i18next.t(
        this.inhibitAllShortcutsID > 0
          ? 'main.un-inhibit-shortcuts'
          : 'main.inhibit-shortcuts'
      ),
      click: () => this.toggleShortcutInhibition(),
    });

    template.push({ type: 'separator' });

    // Add an entry to quit the application.
    template.push({
      label: i18next.t('main.quit'),
      role: 'quit',
    });

    const contextMenu = Menu.buildFromTemplate(template);
    this.tray.setContextMenu(contextMenu);
  }

  /**
   * This binds the shortcuts for all menus. It will unbind all shortcuts first. This
   * method is called once initially and then whenever the settings change.
   */
  private async bindShortcuts() {
    // This async function should not be run twice at the same time.
    if (this.bindingShortcuts) {
      return;
    }

    this.bindingShortcuts = true;

    // First, we collect all shortcuts / shortcut IDs of all menus.
    let shortcuts = this.menuSettings.get('menus').map((menu) => this.getTrigger(menu));

    // The shortcut for toggling all shortcuts is bound as well. It must not be affected
    // when all shortcuts are inhibited, else it could not be used to re-enable them.
    const toggleShortcut = this.getToggleShortcutsShortcut();
    shortcuts.push(toggleShortcut);

    // Make them unique.
    shortcuts = Array.from(new Set(shortcuts)).filter((trigger) => trigger !== '');

    // Finally, we bind the shortcuts.
    try {
      await this.backend.setUninhibitableShortcuts(
        toggleShortcut ? [toggleShortcut] : []
      );
      await this.backend.bindShortcuts(shortcuts);
    } catch (error) {
      Notification.show({
        title: 'Failed to bind shortcut',
        message: error instanceof Error ? error.message : error,
        type: 'error',
      });
    }

    this.bindingShortcuts = false;
  }

  /**
   * Returns the shortcut which toggles the inhibition of all other shortcuts. This is
   * only supported on backends which can bind shortcuts directly. On all other backends,
   * or if no shortcut is set, an empty string is returned.
   *
   * @returns The shortcut or an empty string.
   */
  private getToggleShortcutsShortcut() {
    return this.backend.getBackendInfo().supportsShortcuts
      ? this.normalizeTrigger(this.generalSettings.get('toggleShortcutsShortcut'))
      : '';
  }

  /**
   * Returns the string which is used to bind the given menu: Either its normalized
   * shortcut or its shortcut ID, depending on what the backend supports.
   *
   * @param menu The menu to get the trigger for.
   * @returns The trigger. Empty if the menu is not bound.
   */
  public getTrigger(menu: DeepReadonly<MenuType>) {
    return this.backend.getBackendInfo().supportsShortcuts
      ? this.normalizeTrigger(menu.shortcut)
      : menu.shortcutID;
  }

  /**
   * On backends which bind shortcuts directly, triggers are key combinations which can be
   * written in different ways. They have to be normalized before they can be compared.
   * Shortcut IDs are returned unchanged.
   *
   * @param trigger The shortcut or shortcut ID.
   * @returns The normalized shortcut or the unchanged shortcut ID.
   */
  public normalizeTrigger(trigger: string) {
    return this.backend.getBackendInfo().supportsShortcuts
      ? normalizeShortcut(trigger || '', process.platform === 'darwin')
      : trigger;
  }

  /**
   * Temporarily disables all shortcuts or re-enables them. This is called by the
   * corresponding tray menu entry and by the shortcut for toggling all shortcuts. The
   * tray menu is updated so that the label of its entry always reflects the current
   * state.
   */
  private async toggleShortcutInhibition() {
    if (this.inhibitAllShortcutsID > 0) {
      await this.backend.releaseInhibition(this.inhibitAllShortcutsID);
      this.inhibitAllShortcutsID = 0;
    } else {
      this.inhibitAllShortcutsID = await this.backend.inhibitAllShortcuts();
    }

    this.updateTrayMenu();
  }

  /**
   * Gets the directory where presets for a specific menu theme are stored. All presets
   * are stored in the user's config directory to ensure they persist even if the theme is
   * updated or located in the app's bundled assets.
   *
   * @param themeId The ID of the theme.
   * @returns The absolute path to the presets directory for the given theme.
   */
  private getUserThemePresetsDirectory(themeId: string): string {
    return path.join(getConfigDirectory(), 'menu-themes', themeId, 'presets');
  }

  /**
   * Loads all presets from a given directory.
   *
   * @param presetsDirectory The directory to load presets from.
   * @returns An array of presets with their names and colors.
   */
  private async loadPresetsFromDirectory(presetsDirectory: string) {
    const presets: Array<{
      name: string;
      colors: Record<string, string>;
    }> = [];

    try {
      // Check if directory exists
      const exists = await fs.promises
        .access(presetsDirectory, fs.constants.F_OK)
        .then(() => true)
        .catch(() => false);

      if (!exists) {
        return presets;
      }

      const files = await fs.promises.readdir(presetsDirectory);

      for (const file of files) {
        const full = path.join(presetsDirectory, file);

        try {
          const stat = await fs.promises.stat(full);

          // Only consider files (not subdirectories) and JSON files.
          if (!stat.isFile() || path.extname(file).toLowerCase() !== '.json') {
            continue;
          }

          const presetName = path.basename(file, '.json');

          try {
            const content = await fs.promises.readFile(full, { encoding: 'utf8' });
            const data = json5.parse(content);

            // Validate the structure: must be an object with a `colors` object.
            if (
              !data ||
              typeof data !== 'object' ||
              !data.colors ||
              typeof data.colors !== 'object'
            ) {
              console.error(
                `Failed to load preset "${presetName}": Invalid structure: missing or invalid colors object`
              );
              continue;
            }

            const colors: Record<string, string> = {};
            let hasInvalidColor = false;

            for (const [k, v] of Object.entries(data.colors)) {
              if (typeof v !== 'string') {
                hasInvalidColor = true;
                break;
              }
              colors[k] = v;
            }

            if (hasInvalidColor) {
              console.error(
                `Failed to load preset "${presetName}": Invalid color value: colors must be strings`
              );
              continue;
            }

            presets.push({ name: presetName, colors });
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error(`Failed to parse preset "${presetName}":`, errorMessage);
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          console.error(`Failed to read preset file "${file}":`, errorMessage);
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(
        `Failed to read presets directory "${presetsDirectory}":`,
        errorMessage
      );
    }

    return presets;
  }

  /**
   * This finds the path to a menu or sound theme's JSON or JSON5 file with the given
   * directory names. So this searches for a "directory/theme.json(5)" file. It will first
   * look for the theme in the user's data directory. If it is not found there, it will
   * look in the app's assets directory.
   *
   * If the theme is not found, an empty string is returned.
   *
   * @param directory The name of the directory where the theme is located. For now, this
   *   should be either "menu-themes" or "sound-themes".
   * @param theme The name of the theme's subdirectory.
   * @returns The absolute path to the menu theme's directory.
   */
  private async findThemePath(directory: string, theme: string) {
    const testPaths = [
      path.join(getConfigDirectory(), `${directory}/${theme}`),
      path.join(__dirname, `../renderer/assets/${directory}/${theme}`),
    ];

    const testFiles = ['theme.json', 'theme.json5'];

    for (const testPath of testPaths) {
      for (const testFile of testFiles) {
        const metaPath = path.join(testPath, testFile);
        const exists = await fs.promises
          .access(metaPath, fs.constants.F_OK)
          .then(() => true)
          .catch(() => false);

        if (exists) {
          return metaPath;
        }
      }
    }

    return '';
  }

  /**
   * This finds the path to the given icon-theme directory name. If the theme is not
   * found, an empty string is returned. Kando will first look for the theme in the user's
   * data directory. If it is not found there, it will look in the app's assets
   * directory.
   *
   * @param theme The name of the icon theme's directory.
   * @returns The absolute path to the icon-theme directory.
   */
  private async findIconThemePath(theme: string) {
    const testPaths = [
      path.join(getConfigDirectory(), 'icon-themes'),
      path.join(__dirname, '../renderer/assets/icon-themes'),
    ];

    for (const testPath of testPaths) {
      const themePath = path.join(testPath, theme);
      const exists = await fs.promises
        .access(themePath, fs.constants.F_OK)
        .then(() => true)
        .catch(() => false);

      if (exists) {
        return themePath;
      }
    }

    console.error(`Icon theme "${theme}" not found. Will look ugly.`);

    return '';
  }

  /**
   * This returns a list of all image files in the given directory and its subdirectories.
   * The paths are relative to the icon theme directory.
   *
   * @param directory The directory to search for image files.
   * @returns A list of all image files in the directory.
   */
  private async listIconsRecursively(directory: string) {
    return new Promise<string[]>((resolve) => {
      fs.readdir(directory, { withFileTypes: true, recursive: true }, (error, files) => {
        if (error) {
          console.error(error);
          resolve([]);
          return;
        }

        // Filter by mimetype to only return image files.
        files = files.filter((file) => {
          if (!file.isFile()) {
            return false;
          }

          const mimeType = mime.lookup(file.name);
          return mimeType && mimeType.startsWith('image/');
        });

        // We return the relative path of the files to the icon theme directory.
        resolve(
          files.map((file) =>
            path.relative(directory, path.join(file.parentPath, file.name))
          )
        );
      });
    });
  }

  /**
   * This returns a list of all unique subdirectory names in the given directories. This
   * is used to find all available menu and icon themes.
   *
   * @returns A list of all unique subdirectory names.
   */
  private async listSubdirectories(paths: string[]) {
    const subdirectories = new Set<string>();

    for (const testPath of paths) {
      const exists = await fs.promises
        .access(testPath, fs.constants.F_OK)
        .then(() => true)
        .catch(() => false);

      if (exists) {
        const files = await fs.promises.readdir(testPath);
        for (const file of files) {
          const fileInfo = await fs.promises.stat(path.join(testPath, file));
          if (fileInfo.isDirectory()) {
            subdirectories.add(file);
          }
        }
      }
    }

    return Array.from(subdirectories);
  }

  /**
   * This loads the description of the menu theme with the given name. The description
   * includes the path to the CSS file of the theme. If the theme is not found, the
   * default theme is used instead.
   *
   * Returns a description with `loadFailed: true` if the theme file cannot be read or
   * parsed (e.g. invalid JSON5). That sentinel is excluded from the theme list and
   * triggers a fallback to the default theme when the broken theme is currently
   * selected.
   *
   * @param theme The name of the menu theme.
   * @returns The description of the menu theme, or a stub with `loadFailed: true`.
   */
  private async loadMenuThemeDescription(theme: string): Promise<MenuThemeDescription> {
    let metaFile = await this.findThemePath('menu-themes', theme);

    if (!metaFile) {
      console.error(`Menu theme "${theme}" not found. Using default theme instead.`);
      metaFile = path.join(
        __dirname,
        `../renderer/assets/menu-themes/default/theme.json5`
      );
    }

    return parseMenuThemeFile(metaFile);
  }

  /**
   * This loads the description of the sound theme with the given name. If the theme is
   * not found, an empty theme is used instead. In this case, an error message is printed
   * to the console except for the 'none' theme.
   *
   * @param theme The name of the sound theme.
   * @returns The description of the sound theme.
   */
  private async loadSoundThemeDescription(theme: string) {
    const metaFile = await this.findThemePath('sound-themes', theme);
    const engineVersion = 2;

    const emptyTheme: SoundThemeDescription = {
      id: 'none',
      name: 'None',
      directory: '',
      engineVersion,
      themeVersion: '',
      author: '',
      license: '',
      sounds: {} as Record<MenuInteractionType, SoundEffect>,
    };

    if (!metaFile) {
      if (theme !== 'none') {
        console.warn(`Sound theme "${theme}" not found.`);
        return { ...emptyTheme, id: theme, name: theme, loadFailed: true };
      }

      return emptyTheme;
    }

    const description = await parseSoundThemeFile(metaFile);

    if (description.loadFailed) {
      return { ...emptyTheme, id: theme, name: theme, loadFailed: true };
    }

    if (description.engineVersion !== engineVersion) {
      console.warn(
        `Sound theme "${theme}" has unsupported engine version ${description.engineVersion}. Must be ${engineVersion}.`
      );
      return { ...emptyTheme, id: theme, name: theme, loadFailed: true };
    }

    return description;
  }

  /**
   * Depending on the operating system, we create a different example menu. The structure
   * of the menu is similar on all platforms, but the shortcuts and commands are
   * different.
   *
   * All menu configurations are stored in the `example-menus` directory.
   */
  private createExampleMenu(): MenuType {
    // To enable localization of the example menus, we need to lookup the strings with
    // i18next after loading the menu structure from JSON. i18next-cli cannot extract
    // the strings from JSON files, therefore we have to specify all strings from the
    // example menus here in a comment. This way, the parser will find them.
    /*
    i18next.t('example-menu.name')
    i18next.t('example-menu.apps.submenu')
    i18next.t('example-menu.apps.safari')
    i18next.t('example-menu.apps.web-browser')
    i18next.t('example-menu.apps.email')
    i18next.t('example-menu.apps.apple-music')
    i18next.t('example-menu.apps.gimp')
    i18next.t('example-menu.apps.paint')
    i18next.t('example-menu.apps.finder')
    i18next.t('example-menu.apps.file-browser')
    i18next.t('example-menu.apps.terminal')
    i18next.t('example-menu.web-links.submenu')
    i18next.t('example-menu.web-links.google')
    i18next.t('example-menu.web-links.kando-on-github')
    i18next.t('example-menu.web-links.kando-on-kofi')
    i18next.t('example-menu.web-links.kando-on-youtube')
    i18next.t('example-menu.web-links.kando-on-discord')
    i18next.t('example-menu.next-workspace')
    i18next.t('example-menu.clipboard.submenu')
    i18next.t('example-menu.clipboard.paste')
    i18next.t('example-menu.clipboard.copy')
    i18next.t('example-menu.clipboard.cut')
    i18next.t('example-menu.audio.submenu')
    i18next.t('example-menu.audio.next-track')
    i18next.t('example-menu.audio.play-pause')
    i18next.t('example-menu.audio.mute')
    i18next.t('example-menu.audio.previous-track')
    i18next.t('example-menu.windows.submenu')
    i18next.t('example-menu.windows.mission-control')
    i18next.t('example-menu.windows.toggle-maximize')
    i18next.t('example-menu.windows.tile-right')
    i18next.t('example-menu.windows.close-window')
    i18next.t('example-menu.windows.tile-left')
    i18next.t('example-menu.previous-workspace')
    i18next.t('example-menu.bookmarks.submenu')
    i18next.t('example-menu.bookmarks.downloads')
    i18next.t('example-menu.bookmarks.videos')
    i18next.t('example-menu.bookmarks.pictures')
    i18next.t('example-menu.bookmarks.documents')
    i18next.t('example-menu.bookmarks.desktop')
    i18next.t('example-menu.bookmarks.home')
    i18next.t('example-menu.bookmarks.music')
    i18next.t('example-menu.cosmic.send-to.submenu')
    i18next.t('example-menu.cosmic.send-to.coding')
    i18next.t('example-menu.cosmic.send-to.browsing')
    i18next.t('example-menu.cosmic.send-to.files')
    i18next.t('example-menu.cosmic.send-to.chat')
    i18next.t('example-menu.cosmic.send-to.media')
    i18next.t('example-menu.cosmic.go-to.submenu')
    i18next.t('example-menu.cosmic.go-to.main')
    i18next.t('example-menu.cosmic.go-to.coding')
    i18next.t('example-menu.cosmic.go-to.browsing')
    i18next.t('example-menu.cosmic.go-to.files')
    i18next.t('example-menu.cosmic.go-to.chat')
    i18next.t('example-menu.cosmic.go-to.media')
    i18next.t('example-menu.cosmic.window.submenu')
    i18next.t('example-menu.cosmic.window.toggle-maximize')
    i18next.t('example-menu.cosmic.window.minimize')
    i18next.t('example-menu.cosmic.window.fullscreen')
    i18next.t('example-menu.cosmic.window.sticky')
    i18next.t('example-menu.cosmic.window.close')
    i18next.t('example-menu.cosmic.maximize')
    i18next.t('example-menu.cosmic.apps.submenu')
    i18next.t('example-menu.cosmic.apps.terminal')
    i18next.t('example-menu.cosmic.apps.files')
    i18next.t('example-menu.cosmic.apps.web-browser')
    i18next.t('example-menu.cosmic.apps.email')
    i18next.t('example-menu.cosmic.apps.settings')
    i18next.t('example-menu.cosmic.capture.submenu')
    i18next.t('example-menu.cosmic.capture.screenshot')
    i18next.t('example-menu.cosmic.capture.screenshot-now')
    i18next.t('example-menu.cosmic.capture.copy')
    i18next.t('example-menu.cosmic.capture.cut')
    i18next.t('example-menu.cosmic.capture.paste')
    i18next.t('example-menu.cosmic.capture.paste-plain')
    i18next.t('example-menu.cosmic.system.submenu')
    i18next.t('example-menu.cosmic.system.lock')
    i18next.t('example-menu.cosmic.system.suspend')
    i18next.t('example-menu.cosmic.system.cosmic-settings')
    i18next.t('example-menu.cosmic.system.kando-settings')
    i18next.t('example-menu.cosmic.web-links.submenu')
    i18next.t('example-menu.cosmic.web-links.cosmic')
    i18next.t('example-menu.cosmic.web-links.kando-docs')
    i18next.t('example-menu.cosmic.web-links.kando-on-github')
    i18next.t('example-menu.cosmic.web-links.kando-on-kofi')
    i18next.t('example-menu.cosmic.web-links.kando-on-discord')
    i18next.t('example-menu.cosmic.name')
    */

    let menu: MenuType;

    if (process.platform === 'win32') {
      menu = require('./example-menus/windows.json');
    } else if (process.platform === 'darwin') {
      menu = require('./example-menus/macos.json');
    } else if ((process.env.XDG_CURRENT_DESKTOP || '').toLowerCase() === 'cosmic') {
      menu = require('./example-menus/cosmic.json');
    } else {
      menu = require('./example-menus/linux.json');
    }

    const translate = (item: MenuItem | RootMenuItem) => {
      item.name = i18next.t(item.name as ParseKeys, item.name);
      if (item.type === 'submenu' || item.type === 'root') {
        for (const child of item.children) {
          translate(child);
        }
      }
    };

    translate(menu.root);

    return menu;
  }
}
