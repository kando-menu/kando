//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

export type Native = {
  /**
   * This simulates a mouse movement.
   *
   * @param dx The horizontal movement in pixels.
   * @param dy The vertical movement in pixels.
   */
  movePointer(dx: number, dy: number): void;

  /**
   * This simulates a key press or release.
   *
   * @param keycode The X11 scan code to simulate.
   * @param down If true, a key press is simulated. Otherwise, a key release is simulated.
   */
  simulateKey(keycode: number, down: boolean): void;

  /**
   * This gets the pointer's position and work area size by spawning a temporary
   * wlr_layer_shell overlay surface.
   *
   * @param mouseTimeout Milliseconds to wait for a pointer event if there is no touch
   *   device.
   * @param touchTimeout Milliseconds to wait for a pointer or touch event if there is a
   *   touch device.
   * @param nudgePointer If true, a zero-length motion is sent through a virtual pointer
   *   after the surface is mapped. This is required on compositors which only send a
   *   pointer-enter event once the pointer moves.
   */
  getPointerPositionAndWorkAreaSize(
    mouseTimeout: number,
    touchTimeout: number,
    nudgePointer?: boolean
  ): {
    pointerX: number;
    pointerY: number;
    pointerGetTimedOut: boolean;
    workAreaWidth: number;
    workAreaHeight: number;
    outputX: number;
    outputY: number;
  };

  /** Lists all currently open windows using the foreign-toplevel protocol. */
  getOpenWindows(): Array<{ windowName: string; appName: string }>;

  /** Gets the currently focused window using the foreign-toplevel protocol. */
  getFocusedWindow(): { windowName: string; appName: string } | null;

  /** Focuses the given window using the foreign-toplevel protocol. */
  focusWindow(windowName: string, appName: string): void;
};

const native: Native = require('./../../../../../../build/Release/NativeWLR.node');

export { native };
