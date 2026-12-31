//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { getScreenArea, MenuConditions, ScreenArea } from './menu-conditions';
import { testStringCondition } from './string-condition';

/** A menu which may require a shortcut to be bound. */
export type ShortcutCandidate = { trigger: string; conditions?: MenuConditions };

/** The properties of the focused window which menu conditions can refer to. */
export type WindowContext = { appName: string; windowName: string };

/** Describes which shortcuts should be bound and what has to be watched for changes. */
export type BindingPlan = {
  /** The triggers to bind, without duplicates, in menu order. */
  boundTriggers: string[];

  /** Whether the focused window has to be watched. */
  needsWindow: boolean;

  /** Whether the title of the focused window has to be watched. */
  needsTitles: boolean;

  /** The screen areas to watch. The key is the JSON string of the area. */
  areas: Map<string, ScreenArea>;
};

/**
 * Like testStringCondition(), but returns true if the outcome is not known because there
 * is no value.
 *
 * @param condition The condition to check.
 * @param value The app name or window name.
 * @returns False only if the value definitely does not fulfill the condition.
 */
function mayMatch(condition: string | undefined, value: string | undefined) {
  return !condition || value === undefined || testStringCondition(condition, value);
}

/**
 * Computes which shortcuts have to be bound. A trigger is bound if at least one of its
 * menus could be opened in the given context. Whenever this cannot be decided, the
 * trigger is bound. The conditions are checked again once a shortcut is pressed.
 *
 * @param input The menus and the triggers which are always bound, as well as the current
 *   window context, whether window titles can be watched, and for each watched screen
 *   area whether the pointer is inside of it.
 * @returns The triggers to bind and what has to be watched.
 */
export function computeBindings(input: {
  menus: ShortcutCandidate[];
  alwaysBound: string[];
  context: WindowContext | null;
  titlesAvailable: boolean;
  areaStates: ReadonlyMap<string, boolean>;
}): BindingPlan {
  const { menus, alwaysBound, context, titlesAvailable, areaStates } = input;
  const boundTriggers: string[] = [];
  const areas = new Map<string, ScreenArea>();
  let needsWindow = false;
  let needsTitles = false;

  const triggers = new Set([...menus.map((m) => m.trigger), ...alwaysBound]);
  triggers.delete('');

  for (const trigger of triggers) {
    const group = menus.filter((m) => m.trigger === trigger);
    const unconditional = group.some(
      ({ conditions: c }) => !c?.appName && !c?.windowName && !getScreenArea(c)
    );

    if (alwaysBound.includes(trigger) || unconditional) {
      boundTriggers.push(trigger);
      continue;
    }

    let bound = false;
    const matchingAreas: ScreenArea[] = [];

    for (const { conditions: c } of group) {
      needsWindow ||= !!(c?.appName || c?.windowName);

      if (!mayMatch(c?.appName, context?.appName)) {
        continue;
      }

      needsTitles ||= !!c?.windowName;

      if (titlesAvailable && !mayMatch(c?.windowName, context?.windowName)) {
        continue;
      }

      const area = getScreenArea(c);
      if (area) {
        matchingAreas.push(area);
      } else {
        bound = true;
      }
    }

    // The pointer only has to be tracked if nothing else keeps the trigger bound.
    if (!bound) {
      for (const area of matchingAreas) {
        const key = JSON.stringify(area);
        areas.set(key, area);
        bound ||= areaStates.get(key) !== false;
      }
    }

    if (bound) {
      boundTriggers.push(trigger);
    }
  }

  return { boundTriggers, needsWindow, needsTitles, areas };
}
