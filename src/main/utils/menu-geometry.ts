//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { Vec2, WMInfo } from '../../common';

/**
 * Computes where the menu window has to be placed and where the pointer is in it.
 *
 * @param info The pointer position and the work area as reported by the backend.
 * @param zoomFactor The zoom factor of the menu window.
 * @returns The window bounds to pass to Electron, as well as the pointer position and the
 *   window size in the coordinate system of the renderer.
 */
export function getMenuGeometry(info: WMInfo, zoomFactor: number) {
  const { workArea, pointerX, pointerY, textScale = 1 } = info;
  const scale = textScale * zoomFactor;

  const windowBounds: Electron.Rectangle = {
    x: workArea.x,
    y: workArea.y,
    width: Math.round(workArea.width / textScale),
    height: Math.round(workArea.height / textScale),
  };
  const mousePosition: Vec2 = {
    x: (pointerX - workArea.x) / scale,
    y: (pointerY - workArea.y) / scale,
  };
  const windowSize: Vec2 = {
    x: workArea.width / scale,
    y: workArea.height / scale,
  };

  return { windowBounds, mousePosition, windowSize };
}
