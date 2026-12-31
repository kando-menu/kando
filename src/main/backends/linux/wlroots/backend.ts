//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { native } from './native';
import { LinuxBackend } from '../backend';
import { GeneralSettings, KeySequence, WindowDescription } from '../../../../common';
import { mapKeys } from '../../../../common/key-codes';
import { Settings } from '../../../../main/settings';

/**
 * This is a partial implementation of the Backend interface for wlroots-based Wayland
 * compositors. It can be used as a base class for other wlroots-based backends. It
 * provides the following functionality:
 *
 * - Moving the mouse pointer using the wlr-virtual-pointer-unstable-v1 protocol.
 * - Sending key input using the virtual-keyboard-unstable-v1 protocol.
 */

type PointerTimeoutBehavior =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'center'
  | 'previously-reported-position';

export abstract class WLRBackend extends LinuxBackend {
  private previouslyReportedX = 0;
  private previouslyReportedY = 0;
  public generalSettings: Settings<GeneralSettings>;

  /** Uses the foreign-toplevel protocol to list currently open windows. */
  public async getOpenWindows(): Promise<WindowDescription[]> {
    return native.getOpenWindows();
  }

  /** Uses the foreign-toplevel protocol to focus the given window. */
  public async focusWindow(window: WindowDescription): Promise<void> {
    native.focusWindow(window.windowName, window.appName);
  }

  /** Uses the foreign-toplevel protocol to get the currently focused window. */
  protected async getFocusedWindow(): Promise<WindowDescription | null> {
    return native.getFocusedWindow();
  }

  /**
   * Moves the pointer by the given amount using the native module which uses the
   * wlr-virtual-pointer-unstable-v1 Wayland protocol.
   *
   * @param dx The amount of horizontal movement.
   * @param dy The amount of vertical movement.
   */
  public async movePointer(dx: number, dy: number) {
    try {
      native.movePointer(dx, dy);
    } catch (error) {
      console.error('Failed to move mouse pointer: ' + error.message);
    }
  }

  /**
   * This simulates a key sequence by sending the keys to the currently focused window
   * using the virtual-keyboard-unstable-v1 Wayland protocol. If one of the given keys in
   * the sequence is not known, an exception will be thrown.
   *
   * @param shortcut The keys to simulate.
   */
  protected override async simulateKeysImpl(keys: KeySequence) {
    // We first need to convert the given DOM key names to X11 key codes. If a key code is
    // not found, this throws an error.
    const keyCodes = mapKeys(keys, 'linux');

    // Now simulate the key presses. We wait a couple of milliseconds if the key has a
    // delay specified.
    for (let index = 0; index < keyCodes.length; index++) {
      if (keys[index].delay > 0) {
        await new Promise((resolve) => {
          setTimeout(resolve, keys[index].delay);
        });
      }

      native.simulateKey(keyCodes[index], keys[index].down);
    }
  }

  /**
   * This gets the pointer's position and work area size. Derived backends may use this in
   * their getWMInfo() implementations.
   *
   * This is only supported on Wayland compositors implementing the wlr-layer-shell
   * protocol. Also, it requires that the compositor automatically sends a pointer-enter
   * event when the surface is created. It seems that for instance Niri does this, but
   * Hyprland and Sway do not. Hence, there the method would block until the user moves
   * the pointer. Backends for such compositors can set `nudgePointer` to make the
   * compositor send the event right away.
   *
   * @param nudgePointer If true, a zero-length virtual pointer motion is sent once the
   *   temporary surface is mapped.
   */
  protected getPointerPositionAndWorkAreaSize(nudgePointer = false) {
    const data = native.getPointerPositionAndWorkAreaSize(
      this.generalSettings.get('wlrootsPointerGetTimeoutMouse'),
      this.generalSettings.get('wlrootsPointerGetTimeoutTouch'),
      nudgePointer
    );
    if (data.pointerGetTimedOut) {
      console.error('Pointer get timed out');
      const defaultBehavior: PointerTimeoutBehavior = this.generalSettings.get(
        'wlrootsPointerGetTimeoutDefaultBehavior'
      );
      switch (defaultBehavior) {
        case 'top-left':
          data.pointerX = data.outputX;
          data.pointerY = data.outputY;
          break;
        case 'top-right':
          data.pointerX = data.outputX + data.workAreaWidth;
          data.pointerY = data.outputY;
          break;
        case 'bottom-left':
          data.pointerX = data.outputX;
          data.pointerY = data.outputY + data.workAreaHeight;
          break;
        case 'bottom-right':
          data.pointerX = data.outputX + data.workAreaWidth;
          data.pointerY = data.outputY + data.workAreaHeight;
          break;
        case 'center':
          data.pointerX = data.outputX + data.workAreaWidth / 2;
          data.pointerY = data.outputY + data.workAreaHeight / 2;
          break;
        case 'previously-reported-position':
          data.pointerX = this.previouslyReportedX;
          data.pointerY = this.previouslyReportedY;
      }
    } else {
      this.previouslyReportedX = data.pointerX;
      this.previouslyReportedY = data.pointerY;
    }
    return data;
  }
}
