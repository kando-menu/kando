//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Alex <alex.castillog33@gmail.com>
// SPDX-License-Identifier: MIT

import type { Menu } from '../../common';
import type { DeepReadonly } from '../settings/settings';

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
export function getCurrentMenuIndex(
  menus: readonly DeepReadonly<Menu>[],
  lastMenu?: DeepReadonly<Menu>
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
