//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

/**
 * Wraps an asynchronous task so that it never runs twice at the same time. Calls which
 * arrive while the task is running are combined into one additional run, so no request is
 * lost.
 *
 * @param task The task to run. It has to handle its own errors.
 * @returns A function which requests a run of the task. The returned promise resolves
 *   once no further runs are pending.
 */
export function createCoalescingRunner(task: () => Promise<void>) {
  let running: Promise<void> | null = null;
  let again = false;

  return () => {
    again = true;
    running ??= (async () => {
      try {
        while (again) {
          again = false;
          await task();
        }
      } finally {
        running = null;
      }
    })();
    return running;
  };
}
