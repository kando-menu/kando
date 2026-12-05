//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { EventEmitter } from 'events';
import { globalShortcut } from 'electron';
import lodash from 'lodash';
import mime from 'mime-types';

import {
  BackendInfo,
  KeySequence,
  WMInfo,
  MenuItem,
  AppDescription,
  WindowDescription,
  GeneralSettings,
  ShortcutRecordingEvent,
  DOUBLE_MODIFIER_SHORTCUT_INTERVAL_MS,
  findMatchingModifierShortcut,
  getSideSpecificModifiers,
  isModifierOnlyShortcut,
  splitModifierSide,
  stripShortcutModifierSides,
} from '../../common';
import { Settings } from '../settings';

/**
 * This abstract class must be extended by all backends. A backend is responsible for
 * communicating with the operating system in ways impossible with the standard electron
 * APIs. It provides methods to bind global shortcuts (which is not possible on all
 * platforms using electron only), move the mouse pointer, simulate keyboard shortcuts, or
 * to get information about the currently focused window.
 *
 * If a global shortcut is activated, it will emit the 'shortcutPressed' event with the
 * activated shortcut as the first argument.
 *
 * See index.ts for information about how the backend is selected.
 */
export abstract class Backend extends EventEmitter {
  /** A list of all shortcuts which are currently bound. */
  private boundShortcuts: string[] = [];

  /**
   * A map of all shortcuts which are currently inhibited. The keys are the inhibition IDs
   * which were returned by inhibitShortcuts().
   */
  private inhibitedShortcuts: Map<number, string> = new Map();

  /** The next inhibition ID to be used. */
  private nextInhibitionID: number = 1;

  /** Polls physical modifier state for shortcuts Electron cannot register on its own. */
  private modifierShortcutMonitor?: ReturnType<typeof setInterval>;

  /** The modifier state observed during the previous polling interval. */
  private modifierShortcutStates: Map<string, boolean> = new Map();

  /** Pending first presses of modifier shortcuts which may become double presses. */
  private modifierShortcutTaps: Map<
    string,
    {
      pressedAt: number;
      timeout: ReturnType<typeof setTimeout>;
    }
  > = new Map();

  /**
   * A list of bound shortcuts which are not affected by inhibitAllShortcuts(). This is
   * used for the shortcut which toggles the inhibition of all other shortcuts: It must
   * stay bound, else it would not be possible to re-enable the shortcuts with it.
   */
  private uninhibitableShortcuts: string[] = [];

  /**
   * Each backend must provide some basic information about the backend. See IBackendInfo
   * for more information. This method may be called before the backend is initialized.
   *
   * @returns Some information about the backend.
   */
  public abstract getBackendInfo(): BackendInfo;

  /**
   * This method will be called once when the backend is created. It can be used to
   * connect to some kind of IPC mechanisms.
   *
   * @returns A promise which resolves when the backend is ready to be used.
   */
  public abstract init(generalSettings: Settings<GeneralSettings>): Promise<void>;

  /**
   * This method will be called when Kando is about to exit. It can be used to disconnect
   * from IPC mechanisms or to clean up resources. Also, global shortcuts should be
   * unbound here.
   *
   * @returns A promise which resolves when the backend has been cleaned up.
   */
  public abstract deinit(): Promise<void>;

  /**
   * Starts an exclusive native keyboard capture for shortcut recording. Backends which do
   * not support this return false and continue using regular DOM keyboard events.
   */
  public startShortcutRecordingCapture(
    callback: (event: ShortcutRecordingEvent) => void
  ): boolean {
    void callback;
    return false;
  }

  /** Stops a native keyboard capture started by startShortcutRecordingCapture(). */
  public stopShortcutRecordingCapture(): void {}

  /**
   * Each backend must provide a way to get the name and app of the currently focused
   * window as well as the current pointer position.
   *
   * @returns A promise which resolves to the name and app of the currently focused window
   *   as well as to the current pointer position.
   */
  public abstract getWMInfo(): Promise<WMInfo>;

  /**
   * Each backend must provide a way to get a list of all currently open windows.
   *
   * @returns A promise which resolves to a list of all currently open windows, including
   *   their names and the apps they belong to.
   */
  public abstract getOpenWindows(): Promise<WindowDescription[]>;

  /**
   * Each backend must provide a way to focus a given window.
   *
   * @param window The window to focus.
   * @returns A promise which resolves when the window has been focused.
   */
  public abstract focusWindow(window: WindowDescription): Promise<void>;

  /**
   * Each backend must provide a way to get a list of all installed applications. This is
   * used by the settings window to populate the list of available applications.
   */
  public abstract getInstalledApps(): Promise<Array<AppDescription>>;

  /**
   * Each backend can provide a way to list available system icons. The method should
   * return a map of icon names to something which can be used as CSS image source. That
   * is for instance file paths or base64-encoded data URLs. This is used to create the
   * system icon theme.
   *
   * This method is not implemented by the base class, but can be implemented by derived
   * backends if they support listing system icons.
   *
   * @returns A promise which resolves to a map of icon names to their CSS image sources.
   *   If system icons are not available, it should resolve to an empty map.
   */
  public async getSystemIcons(): Promise<Map<string, string>> {
    return new Map();
  }

  /**
   * Each backend can provide a way to detect changes to the system icons. This method
   * should return true if the system icon theme has changed since the last call to
   * getSystemIcons().
   *
   * @returns A promise which resolves to true if the system icon theme has changed since
   *   the last call to getSystemIcons(), or false if it has not changed or if this is not
   *   implemented by the backend.
   */
  public async systemIconsChanged(): Promise<boolean> {
    // This method is not implemented by the base class, but can be implemented by
    // derived backends if they support detecting changes to system icons.
    return false;
  }

  /**
   * Each backend can provide custom item-creators for dropped files. The implementation
   * in this base class creates a default menu item for the file.
   *
   * @param name The name of the file that was dropped. This is usually the file name
   *   without the path.
   * @param path The full path to the file that was dropped.
   */
  public async createItemForDroppedFile(
    name: string,
    path: string
  ): Promise<MenuItem | null> {
    // If the path is empty, we can't create a menu item.
    if (!path) {
      return null;
    }

    const mimeType = mime.lookup(path);

    // If the mime type is not known, maybe a directory was passed.
    let icon = mimeType ? 'draft' : 'folder';

    if (mimeType) {
      if (mimeType.startsWith('image/')) {
        icon = 'image';
      } else if (mimeType.startsWith('video/') || mimeType.includes('mp4')) {
        icon = 'video_file';
      } else if (mimeType.startsWith('audio/')) {
        icon = 'audio_file';
      } else if (mimeType.startsWith('text/')) {
        icon = 'text_snippet';
      }
    }

    return {
      type: 'button',
      name,
      icon,
      iconTheme: 'material-symbols-rounded',
      selectWorkflow: {
        actions: [
          {
            type: 'open-file',
            path,
          },
          {
            type: 'close-menu',
          },
        ],
      },
    };
  }

  /**
   * Each backend must provide a way to move the pointer.
   *
   * @param dx The amount of horizontal movement.
   * @param dy The amount of vertical movement.
   * @returns A promise which resolves when the pointer has been moved.
   */
  public abstract movePointer(dx: number, dy: number): Promise<void>;

  /**
   * Each backend must provide a way to simulate a key sequence. This is used to execute
   * keyboard macros.
   *
   * @param keys The keys to simulate.
   * @returns A promise which resolves when the key sequence has been simulated.
   */
  public async simulateKeys(keys: KeySequence): Promise<void> {
    await this.simulateKeysImpl(keys);
  }

  /**
   * This binds the given shortcuts globally. What the shortcut strings look like depends
   * on the backend:
   *
   * - For backends which support binding global shortcuts directly (this means if the
   *   IBackendInfo returned by getBackendInfo() contains 'supportsShortcuts: true'), the
   *   string is a key combination as defined by the electron globalShortcut module. See
   *   here: https://www.electronjs.org/docs/latest/api/accelerator
   * - For backends which can not support binding global shortcuts directly
   *   ('supportsShortcuts: false'), the string is some unique ID for the shortcut. This
   *   can be used in some manner to identify the shortcut in the OS's shortcut manager.
   *
   * Calling this method will override all previously bound shortcuts. So calling this
   * method with an empty array will unbind all previously bound shortcuts.
   *
   * @param shortcuts The shortcuts to bind (IDs or key combinations as described above).
   * @returns A promise which resolves when the shortcuts have been bound.
   */
  public async bindShortcuts(shortcuts: string[]): Promise<void> {
    if (!lodash.isEqual(shortcuts, this.boundShortcuts)) {
      const previousShortcuts = Array.from(this.boundShortcuts);
      const previousEffectiveShortcuts = this.getEffectiveShortcuts();
      this.boundShortcuts = shortcuts;
      const currentEffectiveShortcuts = this.getEffectiveShortcuts();

      await this.onShortcutsChanged(
        shortcuts,
        previousShortcuts,
        currentEffectiveShortcuts,
        previousEffectiveShortcuts
      );
    }
  }

  /**
   * Temporarily disables a keyboard shortcut. What this does exactly, depends on the
   * backend: Ideally, it should unbind the given shortcut so that other applications can
   * use it. If this is not possible, backends may choose to just not emit the
   * 'shortcutPressed' signal for the inhibited shortcut.
   *
   * The returned inhibition ID must be used to release the inhibition again using
   * releaseInhibition() later.
   *
   * Multiple inhibitions may be active at the same time. The backend must ensure that
   * shortcuts are only re-enabled when all inhibitions which disabled them have been
   * released.
   *
   * @param shortcut A unique ID or key combination of the shortcut to inhibit. These are
   *   the same as the ones used in the bindShortcuts method.
   * @returns A promise which resolves to an inhibition ID which must be used to release
   *   the inhibition later.
   */
  public async inhibitShortcut(shortcut: string): Promise<number> {
    const inhibitionID = this.nextInhibitionID++;

    const previousEffectiveShortcuts = this.getEffectiveShortcuts();
    this.inhibitedShortcuts.set(inhibitionID, shortcut);
    const currentEffectiveShortcuts = this.getEffectiveShortcuts();

    await this.onShortcutsChanged(
      this.boundShortcuts,
      this.boundShortcuts,
      currentEffectiveShortcuts,
      previousEffectiveShortcuts
    );

    return inhibitionID;
  }

  /**
   * It is also possible to inhibit all currently bound shortcuts at once using this
   * method.
   *
   * @returns A promise which resolves when all shortcuts have been inhibited.
   */
  public async inhibitAllShortcuts(): Promise<number> {
    return this.inhibitShortcut('*');
  }

  /**
   * Sets the shortcuts which should not be affected by inhibitAllShortcuts(). They still
   * have to be bound using bindShortcuts() and they can still be inhibited individually
   * using inhibitShortcut().
   *
   * @param shortcuts The shortcuts or shortcut IDs which should stay bound when all
   *   shortcuts are inhibited.
   * @returns A promise which resolves when the effectively bound shortcuts have been
   *   updated.
   */
  public async setUninhibitableShortcuts(shortcuts: string[]): Promise<void> {
    if (lodash.isEqual(shortcuts, this.uninhibitableShortcuts)) {
      return;
    }

    const previousEffectiveShortcuts = this.getEffectiveShortcuts();
    this.uninhibitableShortcuts = shortcuts;
    const currentEffectiveShortcuts = this.getEffectiveShortcuts();

    // This only changes something if all shortcuts are currently inhibited.
    if (!lodash.isEqual(previousEffectiveShortcuts, currentEffectiveShortcuts)) {
      await this.onShortcutsChanged(
        this.boundShortcuts,
        this.boundShortcuts,
        currentEffectiveShortcuts,
        previousEffectiveShortcuts
      );
    }
  }

  /**
   * Releases a previously created inhibition.
   *
   * @param inhibitionID The inhibition ID that was returned by inhibitShortcut() or
   *   inhibitAllShortcuts().
   * @returns A promise which resolves when the inhibition has been released.
   */
  public async releaseInhibition(inhibitionID: number): Promise<void> {
    if (!this.inhibitedShortcuts.has(inhibitionID)) {
      console.warn(`Tried to release unknown shortcut inhibition ID ${inhibitionID}!`);
      return;
    }

    const previousEffectiveShortcuts = this.getEffectiveShortcuts();
    this.inhibitedShortcuts.delete(inhibitionID);
    const currentEffectiveShortcuts = this.getEffectiveShortcuts();

    await this.onShortcutsChanged(
      this.boundShortcuts,
      this.boundShortcuts,
      currentEffectiveShortcuts,
      previousEffectiveShortcuts
    );
  }

  /**
   * Derived backends should call this method when a global shortcut is pressed.
   *
   * @param shortcut The shortcut that was pressed. This should be the same string as used
   *   in the bindShortcuts method.
   */
  protected onShortcutPressed(shortcut: string): void {
    this.emit('shortcutPressed', shortcut);
  }

  /**
   * This method is called by the bind-shortcuts and inhibit-shortcuts methods above to
   * actually bind the shortcuts. The implementation in this class uses Electron's
   * globalShortcut module, however, this does not work on all platforms. Therefore,
   * derived backends can override this method to provide their own binding logic.
   *
   * Depending on whether the shortcuts got inhibited or bound, the parameters have the
   * following meaning:
   *
   * @param currentShortcuts The shortcuts that should be bound now. Some of these may be
   *   inhibited and should therefore not lead to emitting the 'shortcutPressed' event.
   * @param previousShortcuts The shortcuts that were bound before this call. These may be
   *   the same as currentShortcuts if only the inhibition state changed.
   * @param currentEffectiveShortcuts The list of currently effectively bound shortcuts.
   *   That is the list of all currently bound shortcuts minus the ones which are
   *   currently inhibited by any active inhibition.
   * @param previousEffectiveShortcuts The list of shortcuts which were effectively bound
   *   before this call.
   * @returns A promise which resolves when the shortcuts have been updated.
   */
  protected async onShortcutsChanged(
    currentShortcuts: string[],
    previousShortcuts: string[],
    currentEffectiveShortcuts: string[],
    previousEffectiveShortcuts: string[]
  ): Promise<void> {
    if (lodash.isEqual(currentEffectiveShortcuts, previousEffectiveShortcuts)) {
      return;
    }

    globalShortcut.unregisterAll();
    this.stopModifierShortcutMonitor();

    const modifierOnlyShortcuts =
      currentEffectiveShortcuts.filter(isModifierOnlyShortcut);
    const acceleratorShortcuts = currentEffectiveShortcuts.filter(
      (shortcut) => !isModifierOnlyShortcut(shortcut)
    );

    // Electron accelerators cannot express left and right modifier keys. We therefore
    // register a side-agnostic accelerator and inspect the physical modifier state when
    // it fires. Multiple side variants of the same accelerator share one registration.
    const shortcutsByAccelerator = new Map<string, string[]>();
    for (const shortcut of acceleratorShortcuts) {
      const accelerator = stripShortcutModifierSides(shortcut);
      const shortcuts = shortcutsByAccelerator.get(accelerator) || [];
      shortcuts.push(shortcut);
      shortcutsByAccelerator.set(accelerator, shortcuts);
    }

    const nativeShortcutCandidates: string[] = [];
    for (const [accelerator, shortcuts] of shortcutsByAccelerator) {
      // Electron consumes an accelerator before our callback can inspect which physical
      // modifier side was used. A side-specific shortcut therefore has to be handled by
      // a native hook so that a press on the other side can still reach the active app.
      if (shortcuts.some((shortcut) => this.shouldBindShortcutNatively(shortcut))) {
        nativeShortcutCandidates.push(...shortcuts);
        continue;
      }

      const registered = globalShortcut.register(accelerator, () => {
        const matchingShortcuts = shortcuts.filter((shortcut) =>
          this.matchesPressedModifierSides(shortcut)
        );

        // Prefer an explicitly sided shortcut over an any-side shortcut if both use the
        // same accelerator.
        const shortcut =
          matchingShortcuts.find(
            (candidate) => getSideSpecificModifiers(candidate).length > 0
          ) || matchingShortcuts[0];

        if (shortcut) {
          this.onShortcutPressed(shortcut);
        }
      });

      if (!registered) {
        nativeShortcutCandidates.push(...shortcuts);
      }
    }

    const nativeShortcuts = new Set(
      this.bindSystemShortcuts(nativeShortcutCandidates, modifierOnlyShortcuts)
    );
    for (const shortcut of nativeShortcutCandidates) {
      if (!nativeShortcuts.has(shortcut)) {
        console.warn(`Failed to register global shortcut "${shortcut}".`);
      }
    }

    this.startModifierShortcutMonitor(modifierOnlyShortcuts);
  }

  /**
   * Returns whether a shortcut should bypass Electron's globalShortcut API. Native
   * backends override this for shortcuts whose unmatched events must reach other apps.
   */
  protected shouldBindShortcutNatively(shortcut: string): boolean {
    void shortcut;
    return false;
  }

  /**
   * Gives a platform backend a chance to bind shortcuts which Electron could not
   * register. The return value lists the shortcuts which were bound successfully.
   */
  protected bindSystemShortcuts(
    shortcuts: string[],
    modifierOnlyShortcuts: string[]
  ): string[] {
    void shortcuts;
    void modifierOnlyShortcuts;
    return [];
  }

  /** Starts edge-triggered polling for single- and double-press modifier shortcuts. */
  private startModifierShortcutMonitor(shortcuts: string[]): void {
    if (shortcuts.length === 0) {
      return;
    }

    // Side-agnostic shortcuts must be monitored as two independent physical keys. This
    // ensures that pressing the left and right key once each is not treated as a double
    // press of the same modifier.
    const physicalModifiers = new Set<string>();
    for (const shortcut of shortcuts) {
      const modifier = shortcut.split('+')[0];
      const { base, side } = splitModifierSide(modifier);

      if (modifier === 'Fn') {
        physicalModifiers.add('Fn');
      } else if (side === 'any') {
        physicalModifiers.add(`${base}Left`);
        physicalModifiers.add(`${base}Right`);
      } else {
        physicalModifiers.add(modifier);
      }
    }

    for (const modifier of physicalModifiers) {
      this.modifierShortcutStates.set(modifier, this.isModifierPressed(modifier));
    }

    this.modifierShortcutMonitor = setInterval(() => {
      const newlyPressed: string[] = [];

      for (const modifier of physicalModifiers) {
        const wasPressed = this.modifierShortcutStates.get(modifier) || false;
        const isPressed = this.isModifierPressed(modifier);
        this.modifierShortcutStates.set(modifier, isPressed);

        if (isPressed && !wasPressed) {
          newlyPressed.push(modifier);
        }
      }

      for (const modifier of newlyPressed) {
        this.onModifierPressed(modifier, shortcuts);
      }
    }, 16);

    this.modifierShortcutMonitor.unref();
  }

  /** Stops polling standalone modifier shortcuts and clears the previous key states. */
  private stopModifierShortcutMonitor(): void {
    if (this.modifierShortcutMonitor) {
      clearInterval(this.modifierShortcutMonitor);
      this.modifierShortcutMonitor = undefined;
    }

    for (const tap of this.modifierShortcutTaps.values()) {
      clearTimeout(tap.timeout);
    }

    this.modifierShortcutStates.clear();
    this.modifierShortcutTaps.clear();
  }

  /** Handles a rising edge of one physical modifier key. */
  private onModifierPressed(modifier: string, shortcuts: string[]): void {
    const singlePressShortcut = findMatchingModifierShortcut(shortcuts, modifier, 1);
    const doublePressShortcut = findMatchingModifierShortcut(shortcuts, modifier, 2);

    if (!doublePressShortcut) {
      if (singlePressShortcut) {
        this.onShortcutPressed(singlePressShortcut);
      }
      return;
    }

    const now = Date.now();
    const previousTap = this.modifierShortcutTaps.get(modifier);

    if (
      previousTap &&
      now - previousTap.pressedAt <= DOUBLE_MODIFIER_SHORTCUT_INTERVAL_MS
    ) {
      clearTimeout(previousTap.timeout);
      this.modifierShortcutTaps.delete(modifier);
      this.onShortcutPressed(doublePressShortcut);
      return;
    }

    if (previousTap) {
      clearTimeout(previousTap.timeout);
      this.modifierShortcutTaps.delete(modifier);

      // The timeout may be delayed while the main thread is busy. Do not lose the first
      // single press if another press arrives after the double-press interval.
      if (singlePressShortcut) {
        this.onShortcutPressed(singlePressShortcut);
      }
    }

    const tap = {
      pressedAt: now,
      timeout: setTimeout(() => {
        if (this.modifierShortcutTaps.get(modifier) !== tap) {
          return;
        }

        this.modifierShortcutTaps.delete(modifier);
        if (singlePressShortcut) {
          this.onShortcutPressed(singlePressShortcut);
        }
      }, DOUBLE_MODIFIER_SHORTCUT_INTERVAL_MS),
    };

    tap.timeout.unref();
    this.modifierShortcutTaps.set(modifier, tap);
  }

  /**
   * Returns whether the physical modifiers currently match a shortcut's side selectors.
   * Backends which advertise supportsLeftRightModifiers must override
   * isModifierPressed().
   */
  private matchesPressedModifierSides(shortcut: string): boolean {
    return getSideSpecificModifiers(shortcut).every((modifier) =>
      this.isModifierPressed(modifier)
    );
  }

  /** Returns whether the given side-specific modifier is currently pressed. */
  protected isModifierPressed(modifier: string): boolean {
    return !modifier.endsWith('Left') && !modifier.endsWith('Right');
  }

  /**
   * Each backend must provide a way to simulate a key sequence. This is used to execute
   * keyboard macros.
   *
   * @param keys The keys to simulate.
   * @returns A promise which resolves when the key sequence has been simulated.
   */
  protected abstract simulateKeysImpl(keys: KeySequence): Promise<void>;

  /**
   * A helper method which returns whether the given shortcut is currently inhibited.
   *
   * @param shortcut The shortcut to check.
   * @returns True if the shortcut is currently inhibited, false otherwise.
   */
  protected isShortcutInhibited(shortcut: string): boolean {
    const inhibitedShortcuts = Array.from(this.inhibitedShortcuts.values());

    // If the shortcut is inhibited individually, return true.
    if (inhibitedShortcuts.includes(shortcut)) {
      return true;
    }

    // If all shortcuts are inhibited, return true unless the shortcut is exempt from
    // this.
    return (
      inhibitedShortcuts.includes('*') && !this.uninhibitableShortcuts.includes(shortcut)
    );
  }

  /**
   * A helper method which returns the list of currently effectively bound shortcuts. This
   * means the list of all bound shortcuts minus the ones which are currently inhibited by
   * any active inhibition.
   *
   * @returns The list of currently effectively bound shortcuts.
   */
  private getEffectiveShortcuts(): string[] {
    const inhibitedShortcuts = Array.from(this.inhibitedShortcuts.values());

    // If all shortcuts are inhibited, only the uninhibitable shortcuts stay bound.
    const allInhibited = inhibitedShortcuts.includes('*');

    // Return the bound shortcuts minus the inhibited ones.
    return this.boundShortcuts.filter(
      (s) =>
        !inhibitedShortcuts.includes(s) &&
        (!allInhibited || this.uninhibitableShortcuts.includes(s))
    );
  }
}
