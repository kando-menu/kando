//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Timothée Dravet <timothee.dravet@gmail.com>
// SPDX-License-Identifier: MIT

import { exec } from 'node:child_process';
import i18next from 'i18next';
import { screen } from 'electron';

import { WLRBackend } from '../wlroots/backend';
import { GeneralSettings, WMInfo } from '../../../../common';
import { Settings } from '../../../../main/settings';

/** The part of the output of `swaymsg -t get_workspaces` which we use. */
type SwayWorkspace = {
  focused: boolean;
  rect: { x: number; y: number; width: number; height: number };
};

/**
 * This backend is used on Sway. Sway supports all protocols required by the generic
 * wlroots backend. The position of the focused workspace is queried via swaymsg. Global
 * shortcuts are not bound by Kando; instead, users bind them in their Sway config.
 */
export class SwayBackend extends WLRBackend {
  public getBackendInfo() {
    return {
      name: 'Sway',
      menuWindowType: 'splash',
      supportsListingWindows: true,
      supportsFocusingWindows: true,
      supportsShortcuts: false,
      shortcutHint: i18next.t('backends.sway.shortcut-info'),
      shouldUseTransparentSettingsWindow: true,
    };
  }

  /** Prints a hint, as the user has to set up a window rule and bind the shortcuts. */
  public async init(generalSettings: Settings<GeneralSettings>) {
    console.log(
      `
The Sway backend is experimental! Add this to your Sway config:
  for_window [title="^Kando Menu$"] floating enable, border none, resize set 100 ppt 100 ppt, move position 0 0
  bindsym Ctrl+space exec kando --menu "Example Menu"
`
    );

    this.generalSettings = generalSettings;
  }

  /** Nothing to be done here. */
  public async deinit() {}

  /**
   * The pointer position is retrieved via a native addon which spawns a temporary
   * wlr_layer_shell surface. Sway puts it on the focused output and it covers everything
   * which is not reserved by bars. The reported position is relative to this surface.
   *
   * The menu window however covers the focused workspace. This is the same area but
   * without the outer gaps. We assume that these are the same on opposing sides.
   *
   * @returns The name and app of the currently focused window as well as the current
   *   pointer position and work area.
   */
  public async getWMInfo(): Promise<WMInfo> {
    try {
      // This has to be done before the temporary surface is created.
      const [focusedWindow, workspaces] = await Promise.all([
        this.getFocusedWindow(),
        this.getWorkspaces(),
      ]);

      const workArea = workspaces.find((workspace) => workspace.focused)?.rect;
      if (!workArea) {
        throw new Error('There is no focused workspace.');
      }

      // Sway only sends the pointer-enter event to the temporary surface once the
      // pointer moves, so we nudge it. Else we would always run into the timeout.
      const data = this.getPointerPositionAndWorkAreaSize(true);
      const gapX = (data.workAreaWidth - workArea.width) / 2;
      const gapY = (data.workAreaHeight - workArea.height) / 2;

      return {
        pointerX: workArea.x + data.pointerX - data.outputX - gapX,
        pointerY: workArea.y + data.pointerY - data.outputY - gapY,
        windowName: focusedWindow?.windowName || '',
        appName: focusedWindow?.appName || '',
        workArea,
      };
    } catch (error) {
      console.error('Failed to get WM info:', error);
      return {
        pointerX: 0,
        pointerY: 0,
        windowName: '',
        appName: '',
        workArea: screen.getPrimaryDisplay().workArea,
      };
    }
  }

  /**
   * Shortcuts are bound in the Sway config, so there is nothing to be done here. We still
   * override this method to prevent the base class from trying to bind them.
   */
  protected override async onShortcutsChanged(): Promise<void> {}

  /** Uses swaymsg to get all workspaces. */
  private async getWorkspaces(): Promise<SwayWorkspace[]> {
    let command = 'swaymsg -r -t get_workspaces';

    // If we are inside a flatpak container, we cannot execute commands directly on the
    // host. Instead we need to use flatpak-spawn.
    if (process.env.container && process.env.container === 'flatpak') {
      command = 'flatpak-spawn --host ' + command;
    }

    return new Promise((resolve, reject) => {
      exec(command, (error, stdout) => {
        if (error) {
          reject(error);
          return;
        }

        try {
          resolve(JSON.parse(stdout));
        } catch (parseError) {
          reject(parseError);
        }
      });
    });
  }
}
