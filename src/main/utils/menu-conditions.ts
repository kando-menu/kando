//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

// The matching logic for menu conditions. It is used to choose the menu which is opened
// as well as to decide which shortcuts have to be bound. This module must not import
// anything from Electron, so that it can be unit-tested.

import { testStringCondition } from './string-condition';

/** A rectangle on the screen. Missing bounds are unlimited. */
export type ScreenArea = { xMin?: number; xMax?: number; yMin?: number; yMax?: number };

/** The conditions of a menu. */
export type MenuConditions = Readonly<{
  appName?: string;
  windowName?: string;
  screenArea?: Readonly<ScreenArea>;
}>;

/**
 * The margin in pixels by which a screen area is enlarged before the pointer counts as
 * inside of it. This is only used to decide which shortcuts are bound.
 */
export const AREA_ENTER_MARGIN = 8;

/**
 * The margin which is used if the pointer was inside the screen area before. It is larger
 * than the enter margin to prevent rebinding shortcuts all the time if the pointer is
 * moved along the border of an area.
 */
export const AREA_LEAVE_MARGIN = 16;

/**
 * Returns the screen area condition of a menu.
 *
 * @param conditions The conditions of the menu.
 * @returns The screen area or null if there is no screen area with at least one bound.
 */
export function getScreenArea(conditions?: MenuConditions): ScreenArea | null {
  const area = conditions?.screenArea;

  if (
    area?.xMin != null ||
    area?.xMax != null ||
    area?.yMin != null ||
    area?.yMax != null
  ) {
    return area;
  }

  return null;
}

/**
 * Checks whether a point is inside a screen area. The bounds are inclusive.
 *
 * @param area The screen area.
 * @param x The horizontal position of the point.
 * @param y The vertical position of the point.
 * @param margin The area is enlarged by this amount on all sides.
 * @returns True if the point is inside the area.
 */
export function isInScreenArea(
  area: ScreenArea,
  x: number,
  y: number,
  margin = 0
): boolean {
  return (
    (area.xMin == null || x >= area.xMin - margin) &&
    (area.xMax == null || x <= area.xMax + margin) &&
    (area.yMin == null || y >= area.yMin - margin) &&
    (area.yMax == null || y <= area.yMax + margin)
  );
}

/**
 * Computes how well the conditions of a menu match the current environment. The app name,
 * window name, and screen area are checked in this order. Once a condition is not
 * fulfilled, the following ones are not evaluated anymore.
 *
 * @param conditions The conditions of the menu.
 * @param info The current app name, window name, and pointer position.
 * @returns The number of fulfilled conditions or null if a condition is not fulfilled.
 */
export function getConditionScore(
  conditions: MenuConditions | undefined,
  info: { appName: string; windowName: string; pointerX: number; pointerY: number }
): number | null {
  let score = 0;

  if (conditions?.appName) {
    if (!testStringCondition(conditions.appName, info.appName)) {
      return null;
    }
    score += 1;
  }

  if (conditions?.windowName) {
    if (!testStringCondition(conditions.windowName, info.windowName)) {
      return null;
    }
    score += 1;
  }

  const area = getScreenArea(conditions);
  if (area) {
    if (!isInScreenArea(area, info.pointerX, info.pointerY)) {
      return null;
    }
    score += 1;
  }

  return score;
}
