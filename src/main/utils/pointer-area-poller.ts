//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { Vec2 } from '../../common';
import {
  AREA_ENTER_MARGIN,
  AREA_LEAVE_MARGIN,
  isInScreenArea,
  ScreenArea,
} from './menu-conditions';

/**
 * Polls the pointer position to report whether it is inside of some screen areas. The
 * areas are enlarged by a margin which depends on whether the pointer was inside before.
 */
export class PointerAreaPoller {
  /** The timer for the next poll. */
  private timer: NodeJS.Timeout | null = null;

  /** Incremented by stop() to discard the results of polls which are still running. */
  private generation = 0;

  /**
   * @param getPointer Returns the current pointer position in the same coordinate system
   *   as the screen areas.
   */
  constructor(private getPointer: () => Promise<Vec2>) {}

  /**
   * Starts polling the pointer every 100 ms. Any previous polling is stopped.
   *
   * @param areas The screen areas to check.
   * @param onChange Called after the first poll and then whenever the pointer enters or
   *   leaves one of the areas. It receives for each area whether the pointer is inside.
   */
  public start(areas: ScreenArea[], onChange: (inside: boolean[]) => void) {
    this.stop();
    const generation = this.generation;
    let states: boolean[] | undefined;

    const poll = async () => {
      let next: boolean[];
      try {
        const { x, y } = await this.getPointer();
        next = areas.map((area, index) =>
          isInScreenArea(
            area,
            x,
            y,
            states?.[index] ? AREA_LEAVE_MARGIN : AREA_ENTER_MARGIN
          )
        );
      } catch {
        next = areas.map(() => true);
      }

      if (generation !== this.generation) {
        return;
      }

      if (!states || next.some((inside, index) => inside !== states![index])) {
        states = next;
        onChange(next);
      }

      this.timer = setTimeout(poll, 100);
    };

    poll();
  }

  /** Stops polling. No changes are reported afterwards. */
  public stop() {
    this.generation++;
    if (this.timer) {
      clearTimeout(this.timer);
    }
  }
}
