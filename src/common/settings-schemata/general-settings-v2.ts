//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import * as z from 'zod';
import { GENERAL_SETTINGS_SCHEMA_V1 } from './general-settings-v1';

/**
 * Starting with Kando 3.1.0, the boolean rmbSelectsParent property of the V1 schema is
 * replaced by rightMouseButtonBehavior. Additionally, the behavior of the middle mouse
 * button can now be configured.
 */
export const GENERAL_SETTINGS_SCHEMA_V2 = GENERAL_SETTINGS_SCHEMA_V1.omit({
  rmbSelectsParent: true,
}).extend({
  /**
   * If true, the menu window is hidden on Windows after it has been minimized. A window
   * which is only minimized can break G-Sync / VRR in borderless-windowed games.
   */
  windowsVrrWorkaround: z.boolean().default(false),

  /**
   * Determines what happens when the right mouse button is pressed while the menu is
   * open. 'select' behaves like a left click, 'select-parent' navigates up one level,
   * 'close' closes the menu, and 'nothing' ignores the click.
   */
  rightMouseButtonBehavior: z
    .enum(['nothing', 'close', 'select-parent', 'select'])
    .default('close'),

  /**
   * Determines what happens when the middle mouse button is pressed while the menu is
   * open. 'select' behaves like a left click, 'select-parent' navigates up one level,
   * 'close' closes the menu, and 'nothing' ignores the click.
   */
  middleMouseButtonBehavior: z
    .enum(['nothing', 'close', 'select-parent', 'select'])
    .default('select'),

  /**
   * A global shortcut which temporarily disables all other shortcuts of Kando or
   * re-enables them. This is the same as the corresponding entry in the tray menu. If a
   * menu uses the same shortcut, this shortcut takes priority. This is only used on
   * backends which support binding shortcuts directly. An empty string means no
   * shortcut.
   */
  toggleShortcutsShortcut: z.string().default(''),

  /**
   * If true, the settings window uses the title bar of the operating system instead of
   * Kando's own one. This only takes effect when the settings window is reopened.
   */
  settingsWindowNativeTitlebar: z.boolean().default(false),

  /**
   * This is put in front of the command of all execute-command actions, unless the action
   * has its ignorePrefix property set. An example would be 'uwsm app --'. An empty string
   * means no prefix.
   */
  commandPrefix: z.string().default(''),
});

export type GeneralSettingsV2 = z.infer<typeof GENERAL_SETTINGS_SCHEMA_V2>;
