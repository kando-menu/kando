//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import lodash from 'lodash';

import type { Backend } from './backends/backend';
import { createCoalescingRunner } from './utils/coalescing-runner';
import { ScreenArea } from './utils/menu-conditions';
import {
  BindingPlan,
  computeBindings,
  ShortcutCandidate,
  WindowContext,
} from './utils/shortcut-bindings';

/**
 * This class binds the menu shortcuts. If the backend supports it, only those shortcuts
 * are bound for which a menu could currently be opened. It watches the focused window and
 * the pointer as far as this is required by the menu conditions, and rebinds the
 * shortcuts when something changes.
 */
export class ShortcutManager {
  /** The focused window as last read, or null if it is not known. */
  private context: WindowContext | null = null;

  /** Set if the context has to be read again. */
  private stale = true;

  /** The titles flag of the current watch, or null if windows are not watched. */
  private watchedTitles: boolean | null = null;

  /** False if the backend cannot watch window titles. */
  private titlesAvailable = true;

  /** For each screen area key, whether the pointer is inside of it. */
  private areaStates = new Map<string, boolean>();

  /** The keys of the currently watched screen areas. */
  private watchedAreas: string[] = [];

  /** While this is not empty, the context and the screen areas are frozen. */
  private pauses = new Set<string>();

  /** Limits the delay until the context is read again. */
  private refreshTimer: NodeJS.Timeout | null = null;

  /** Reads the context again once no changes are reported anymore. */
  private settleTimer: NodeJS.Timeout | null = null;

  /** Set once dispose() has been called. */
  private disposed = false;

  /** Rebinds according to the latest settings and context. */
  public readonly update = createCoalescingRunner(async () => {
    try {
      await this.apply();
    } catch (error) {
      this.onError(error);
    }
  });

  /**
   * @param backend The backend which binds the shortcuts.
   * @param getShortcuts Returns the triggers and conditions of all menus, as well as the
   *   shortcut which toggles all shortcuts (or an empty string).
   * @param onError Called if the shortcuts could not be bound.
   */
  constructor(
    private backend: Backend,
    private getShortcuts: () => { menus: ShortcutCandidate[]; toggle: string },
    private onError: (error: unknown) => void
  ) {
    backend.on('windowChanged', () => this.refresh());
  }

  /** Reads the window context again soon. */
  public refresh() {
    if (this.disposed) {
      return;
    }

    // The first timer limits the delay if titles change constantly. The second one
    // catches values which the system updates shortly after the event.
    this.refreshTimer ??= setTimeout(() => {
      this.refreshTimer = null;
      this.invalidate();
    }, 50);
    clearTimeout(this.settleTimer!);
    this.settleTimer = setTimeout(() => this.invalidate(), 250);
  }

  /**
   * Freezes or unfreezes the context. The shortcuts are still rebound if the menu
   * settings change while paused. The context is frozen as long as there is at least one
   * reason to pause.
   *
   * @param reason Why the context is paused or unpaused.
   * @param paused Whether to pause or to unpause.
   */
  public setPaused(reason: 'menu' | 'suspend' | 'lock', paused: boolean) {
    const wasPaused = this.pauses.size > 0;
    if (paused) {
      this.pauses.add(reason);
    } else {
      this.pauses.delete(reason);
    }

    if (wasPaused === this.pauses.size > 0) {
      return;
    }

    if (paused) {
      this.update();
    } else {
      // Delayed, as the system needs a moment to restore the input focus.
      this.refresh();
    }
  }

  /** Stops all watches. No shortcuts are bound afterwards. */
  public async dispose() {
    this.disposed = true;
    clearTimeout(this.refreshTimer!);
    clearTimeout(this.settleTimer!);
    await this.update();

    try {
      await this.backend.unwatchWindows();
      await this.backend.unwatchPointerAreas();
    } catch (error) {
      console.error('Failed to stop watching:', error);
    }
  }

  /** Marks the context as outdated and rebinds the shortcuts. */
  private invalidate() {
    this.stale = true;
    this.update();
  }

  /** Updates the watches and binds the shortcuts. */
  private async apply() {
    if (this.disposed) {
      return;
    }

    const { menus, toggle } = this.getShortcuts();
    const alwaysBound = toggle ? [toggle] : [];

    if (!this.backend.supportsContextualShortcuts()) {
      const all = new Set([...menus.map((m) => m.trigger), ...alwaysBound]);
      all.delete('');
      await this.bind(alwaysBound, [...all]);
      return;
    }

    const compute = () =>
      computeBindings({
        menus,
        alwaysBound,
        context: this.context,
        titlesAvailable: this.titlesAvailable,
        areaStates: this.areaStates,
      });

    await this.syncWindowWatch(compute());

    if (this.watchedTitles !== null && this.stale && this.pauses.size === 0) {
      await this.readContext();

      // The context may require watching titles now. Read again in this case, as the
      // title may have changed before the watch started.
      if ((await this.syncWindowWatch(compute())) && this.watchedTitles !== null) {
        await this.readContext();
      }
    }

    await this.syncPointerWatch(this.pauses.size > 0 ? new Map() : compute().areas);
    await this.bind(alwaysBound, compute().boundTriggers);
  }

  /**
   * Passes the shortcuts to the backend.
   *
   * @param uninhibitable The shortcuts which stay bound if all others are inhibited.
   * @param triggers The shortcuts to bind.
   */
  private async bind(uninhibitable: string[], triggers: string[]) {
    await this.backend.setUninhibitableShortcuts(uninhibitable);
    await this.backend.bindShortcuts(triggers);
  }

  /**
   * Starts or stops watching windows as required.
   *
   * @param plan Describes what has to be watched.
   * @returns True if a watch was started or stopped.
   */
  private async syncWindowWatch(plan: BindingPlan) {
    const wanted = plan.needsWindow ? plan.needsTitles : null;
    if (wanted === this.watchedTitles) {
      return false;
    }

    try {
      if (wanted === null) {
        await this.backend.unwatchWindows();
        this.context = null;
      } else {
        const titles = await this.backend.watchWindows({ titles: wanted });
        this.titlesAvailable = !wanted || titles;
      }
      this.watchedTitles = wanted;

      // Changes may have been missed while the new watch was not active.
      this.stale = true;
    } catch (error) {
      console.error('Failed to watch windows:', error);
      this.watchedTitles = null;
      this.context = null;
      return false;
    }

    return true;
  }

  /** Reads the focused window from the backend. */
  private async readContext() {
    this.stale = false;
    try {
      const { appName, windowName } = await this.backend.getWMInfo();

      // A menu may have been opened in the meantime.
      if (this.pauses.size > 0) {
        this.stale = true;
        return;
      }

      this.context = { appName, windowName };
    } catch (error) {
      console.error('Failed to get WM info:', error);
      this.context = null;
    }
  }

  /**
   * Starts or stops watching screen areas as required.
   *
   * @param areas The areas to watch, indexed by their keys.
   */
  private async syncPointerWatch(areas: Map<string, ScreenArea>) {
    const keys = [...areas.keys()];
    if (lodash.isEqual(keys, this.watchedAreas)) {
      return;
    }
    this.watchedAreas = keys;

    // While paused, the states are kept, so that nothing is rebound due to the pause.
    if (this.pauses.size === 0) {
      for (const key of this.areaStates.keys()) {
        if (!keys.includes(key)) {
          this.areaStates.delete(key);
        }
      }
    }

    try {
      if (keys.length === 0) {
        await this.backend.unwatchPointerAreas();
        return;
      }

      await this.backend.watchPointerAreas([...areas.values()], (inside) => {
        // Ignore late reports for a previous set of areas.
        if (this.watchedAreas !== keys || inside.length !== keys.length) {
          return;
        }
        keys.forEach((key, index) => this.areaStates.set(key, inside[index]));
        this.update();
      });
    } catch (error) {
      // All areas count as matching now. The next update will try again.
      console.error('Failed to watch screen areas:', error);
      this.watchedAreas = [];
      this.areaStates.clear();
    }
  }
}
