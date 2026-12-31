//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/menu/kando           //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { FocusWindowAction } from '../../common';
import { KandoApp } from '../app';
import { DeepReadonly } from '../settings';
import { testStringCondition } from '../utils/string-condition';

/**
 * This action will focus a matching application window.
 *
 * @param action The action for which the focus should be applied.
 * @param app The app which executed the action.
 * @returns A promise which resolves when the focus has been successfully applied.
 */
export async function execute(action: DeepReadonly<FocusWindowAction>, app: KandoApp) {
  const info = app.getBackend().getBackendInfo();
  if (!info.supportsFocusingWindows || !info.supportsListingWindows) {
    console.warn(`Focusing windows is not supported on this platform.`);
    return;
  }

  const openWindows = await app.getBackend().getOpenWindows();

  for (const window of openWindows) {
    if (
      testStringCondition(action.appName, window.appName) &&
      testStringCondition(action.windowName, window.windowName)
    ) {
      await app.getBackend().focusWindow(window);
      return;
    }
  }

  console.warn(`No window found for action ${JSON.stringify(action)}`);
}
