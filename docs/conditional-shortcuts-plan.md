<!--
SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
SPDX-License-Identifier: CC-BY-4.0
-->

# Conditional shortcut bindings

This document records an approved plan which is partially implemented.
It is a precursor to the [mouse shortcut design](mouse-shortcuts-plan.md).

## Status

Steps 1 to 5 (common code) and step 7 (Windows) are implemented.
Steps 6, 8, 9, and 10 (X11, macOS, and GNOME) are still open, so all platforms except Windows bind all shortcuts all the time.
The `ShortcutBindingError` which step 2 adds to the GNOME backend has not been run yet.

The implementation differs from the code below in these points.

- The shortcut manager reads the context again whenever a window watch is started or replaced, as changes may have been missed before.
- If screen areas cannot be watched, their shortcuts stay bound.
- Conditions are matched by `string-condition.ts`, which treats an invalid regex as plain text instead of throwing.
  Such a condition hence does not keep a shortcut bound, and `menu-conditions.ts` has no matching function of its own.
- A failing unwatch call does not abort quitting.
- On Windows, title changes of all processes are watched while a classic console window is focused, as its events are sent by `conhost.exe` but the window reports the process of the program running in it.

Open points for steps 11 and 12.

- Elevated windows and locking the screen have not been checked on Windows.
- Once, "Show desktop" did not release the shortcuts of the previous application on Windows; this could not be reproduced.
- Suspend and resume, as well as multiple monitors with different scaling, have not been checked.
- CPU usage and wakeups have to be measured on macOS and Linux.
  On Windows, only idle time has been sampled so far (three one-minute samples per setup, summed over all Kando processes).
  Context switches were about 12 per second without conditions and with a title condition, and 40 to 65 per second with a screen area condition.
  CPU time was noisy, roughly 50 to 330 ms per minute without screen areas and 240 to 330 ms per minute with them.
  The screen area difference is measurable, so a setting should be discussed.
- The changelog entry only names Windows so far.

## Problem and approach

Menu shortcuts are always bound, and conditions are only checked after activation.
A shortcut for a Photoshop-only menu is therefore swallowed in every other application (see [#857](https://github.com/kando-menu/kando/issues/857) and [#1410](https://github.com/kando-menu/kando/issues/1410)).

On Windows, macOS, X11 (including KDE X11 and Cinnamon), and GNOME Wayland, only bind shortcuts for which some menu could match right now.
Focus and title changes are event-driven; the pointer is only tracked while a screen area condition decides whether a shortcut is bound.
KDE Wayland, Hyprland, Niri, Sway, and Umbriel keep their current behavior, as the OS owns their bindings.

## Decisions

- All four supported platforms are in scope, including the GNOME Shell extension.
- Window title changes are watched, but only if a title condition is relevant.
- Screen area conditions use demand-driven pointer polling.
- No setting is added unless testing shows measurable drawbacks.

## Binding rules

- A trigger is bound if at least one of its menus has no conditions or could match the current context.
- The toggle-shortcuts shortcut is always bound.
- Fail open: keep a shortcut bound if the context cannot be queried or a watcher is unavailable.
- If window titles cannot be watched, title conditions are ignored for binding.
- A screen area whose pointer state is not known yet counts as matching.
- Conditions are still checked at activation, which remains the authority on which menu opens.
- Context updates are frozen while the menu is visible, including its fade-out, and re-evaluated after it is hidden.
- Menu settings changes still rebind while a menu is open, using the frozen context.
- The settings window is treated like any other window.
- Inhibition stays an independent layer on top of the context-filtered list.

## Design

| Part | Responsibility |
| --- | --- |
| `menu-conditions.ts` (new) | Condition matching, shared by activation and binding |
| `shortcut-bindings.ts` (new) | Pure function: which triggers to bind and what has to be watched |
| `shortcut-manager.ts` (new) | Owns the window context, the watch state, and rebinding |
| Backends | Report window changes and whether the pointer is inside screen areas |

- On a window change, the manager reads the context with the existing `getWMInfo()`, so values match activation exactly.
- Screen areas are only watched if no other menu already keeps the trigger bound, and app and title conditions of an area menu currently match.
- The base backend polls the pointer every 100 ms; GNOME polls inside its Shell extension.
- Areas have a small margin with hysteresis for binding only; the activation check stays exact.
- Known limitation: pressing the shortcut right after entering an area can still send it to the focused application.

## Platform notes

| Platform | Window events | Points to verify |
| --- | --- | --- |
| Windows | `SetWinEventHook`: foreground, minimize end, name change scoped to the foreground process | Elevated windows, Alt+Tab, delivery on Electron's main thread |
| X11 | `PropertyNotify` for `_NET_ACTIVE_WINDOW` and the title, read through `uv_poll` without a thread | `BadWindow` for vanished windows, a persistent connection for pointer polling |
| macOS | `NSWorkspace` activation notification, `AXObserver` for focused window and title | Missing Accessibility permission, timer throttling (App Nap), title lag |
| GNOME Wayland | New extension methods and signals | Lock screen handling, older extension versions |

## Implementation steps

### Rules for every step

- Implement the steps in order, one commit per step, and do not start the next step before the current one passes.
- Commit messages start with a gitmoji, like the existing history (for example `:sparkles: Watch window changes on X11`).
- After each step run `npm test`, `npm run lint`, `npm run prettier`, and `npm run tscheck`.
- Native code is rebuilt with `npx cmake-js compile`.
- New source files need the same header comment and SPDX lines as their neighbors.
- Every new class member and exported function gets a doc comment in the style of the surrounding code.
- A backend which does not override `supportsContextualShortcuts()` must behave exactly as before.
- Do not add settings or translatable strings.
- Code blocks below are starting points; adapt imports and doc comments, but keep the order of operations.
- Windows and macOS code can only be compiled on those systems, as CI only runs on Linux; if you cannot compile a step, say so instead of marking it as done.

| Step | Content | Needs |
| --- | --- | --- |
| 1 | Condition matching module | |
| 2 | Safe rebinding | |
| 3 | Binding computation | 1 |
| 4 | Backend interface and pointer polling | 1 |
| 5 | Shortcut manager | 2, 3, 4 |
| 6 | X11 | 5 |
| 7 | Windows | 5 |
| 8 | macOS | 5 |
| 9 | GNOME Shell extension | 4 |
| 10 | GNOME backend | 5, 9 |
| 11 | Validation | 6, 7, 8, 10 |
| 12 | Documentation | 11 |

### Step 1: Condition matching module

Goal: move condition matching out of `MenuWindow` without changing behavior.

Create `src/main/utils/menu-conditions.ts`, which must not import anything from Electron.

```ts
export type ScreenArea = { xMin?: number; xMax?: number; yMin?: number; yMax?: number };

export type MenuConditions = Readonly<{
  appName?: string;
  windowName?: string;
  screenArea?: Readonly<ScreenArea>;
}>;

export const AREA_ENTER_MARGIN = 8;
export const AREA_LEAVE_MARGIN = 16;
```

It exports these functions.

- `testStringCondition(condition: string, value: string): boolean`: move the inner function of `chooseMenu()` verbatim, including that an invalid regex throws.
- `getScreenArea(conditions?: MenuConditions): ScreenArea | null`: returns the area only if at least one of the four bounds is not `null` or `undefined`.
- `isInScreenArea(area: ScreenArea, x: number, y: number, margin = 0): boolean`: the bounds are inclusive, missing bounds are ignored, and the margin enlarges the area on all sides.
- `getConditionScore(conditions: MenuConditions | undefined, info: { appName: string; windowName: string; pointerX: number; pointerY: number }): number | null`.

`getConditionScore()` returns the number of fulfilled conditions, or `null` if one is not fulfilled.
It checks app name, window name, and screen area in this order and returns early, so a later invalid regex is not evaluated.
Empty strings are no condition, and missing `conditions` give `0`.

In [`menu-window.ts`](../src/main/menu-window.ts), replace everything in the `menus.forEach` callback after the trigger and name check with this.

```ts
const score = getConditionScore(menu.conditions, info);
scores[index] = score === null ? 0 : scores[index] + score;
```

Leave the similar function in [`focus-window.ts`](../src/main/actions/focus-window.ts) unchanged.

Tests in `test/unit-tests/menu-conditions.spec.ts`, using `mocha` and `chai` like the existing tests:

- Text conditions are case-insensitive substrings.
- `/^Gimp$/i` works as a regex with flags.
- Two fulfilled conditions give `2`, and one failing condition gives `null`.
- An empty `screenArea` object counts as no condition.
- With `{ xMax: 10 }`, `x = 18` is inside with margin `8` and `x = 19` is not.

Done when: the tests pass and `chooseMenu()` contains no matching logic anymore.

### Step 2: Safe rebinding

Goal: no rebind request is lost, and no two calls of `onShortcutsChanged()` overlap.

Create `src/main/utils/coalescing-runner.ts`.
The task passed to it must handle its own errors.

```ts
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
```

In [`app.ts`](../src/main/app.ts):

- Remove the `bindingShortcuts` field.
- Rename the body of `bindShortcuts()` to `applyShortcuts()`, without the flag, and with the whole body inside the `try` block.
- Add `private bindShortcuts = createCoalescingRunner(() => this.applyShortcuts());`.

In [`backend.ts`](../src/main/backends/backend.ts):

- Add the queue below.
- Replace all four direct calls of `this.onShortcutsChanged(...)` with `this.queueShortcutUpdate(...)`, keeping the arguments.
- Keep computing the effective shortcuts synchronously before queuing, as the code does now.

```ts
private shortcutUpdates: Promise<void> = Promise.resolve();

private queueShortcutUpdate(...args: Parameters<Backend['onShortcutsChanged']>) {
  const update = this.shortcutUpdates.then(() => this.onShortcutsChanged(...args));
  this.shortcutUpdates = update.catch(() => {});
  return update;
}
```

Also add and export `class ShortcutBindingError extends Error` to `backend.ts`, with a `readonly shortcuts: string[]` property.
In the [GNOME backend](../src/main/backends/linux/gnome/wayland/backend.ts), collect all shortcuts for which `BindShortcut` returned `false` and throw this error with the message `'Invalid shortcut or it is already in use.'`.
In `app.ts`, keep a `Set<string>` of reported shortcuts.
For a `ShortcutBindingError`, show the notification only if at least one of its shortcuts is not in the set, then add all of them.
Clear the set when the `menus` or `toggleShortcutsShortcut` settings change, so editing gives feedback again.
Other errors are reported as before.

Tests:

- `test/unit-tests/coalescing-runner.spec.ts`: three calls while idle run the task twice, and a later call runs it once more.
- In [`shortcut-inhibition.spec.ts`](../test/unit-tests/shortcut-inhibition.spec.ts): with a delayed `onShortcutsChanged()`, two unawaited `bindShortcuts()` calls run one after the other and in order, and a failing call does not block the next one.

Done when: all existing shortcut tests still pass.

### Step 3: Binding computation

Goal: a pure function which decides what to bind and what to watch.

Create `src/main/utils/shortcut-bindings.ts`, which imports only from `menu-conditions.ts`.

```ts
export type ShortcutCandidate = { trigger: string; conditions?: MenuConditions };
export type WindowContext = { appName: string; windowName: string };

export type BindingPlan = {
  /** The triggers to bind, without duplicates, in menu order. */
  boundTriggers: string[];
  needsWindow: boolean;
  needsTitles: boolean;
  /** The screen areas to watch. The key is the JSON string of the area. */
  areas: Map<string, ScreenArea>;
};

function mayMatch(condition: string | undefined, value: string | undefined) {
  if (!condition || value === undefined) {
    return true;
  }
  try {
    return testStringCondition(condition, value);
  } catch {
    return true;
  }
}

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
```

Tests in `test/unit-tests/shortcut-bindings.spec.ts`:

| Menus for trigger `A` | Input | Expected |
| --- | --- | --- |
| app `gimp` | context `gimp` | bound |
| app `gimp` | context `firefox` | not bound |
| app `gimp` | no context | bound |
| app `gimp`, plus one without conditions | context `firefox` | bound, `needsWindow` false |
| app `gimp`, window `x` | context `firefox` | `needsTitles` false |
| app `gimp`, window `x` | context `gimp` with empty title | not bound, `needsTitles` true |
| app `gimp`, window `x` | same, titles unavailable | bound |
| app `/(/` | context `firefox` | bound |
| area only | no area state | bound, one area |
| area only | area state `false` | not bound, one area |
| area only, plus one without conditions | any | no areas |

Also test that an `alwaysBound` trigger is bound without any menu, and that empty strings are ignored.

Done when: the tests pass.

### Step 4: Backend interface and pointer polling

Goal: give the manager a platform-independent way to watch windows and screen areas.

Create `src/main/utils/pointer-area-poller.ts`.

```ts
export class PointerAreaPoller {
  private timer: NodeJS.Timeout | null = null;
  private generation = 0;

  constructor(private getPointer: () => Promise<Vec2>) {}

  public start(areas: ScreenArea[], onChange: (inside: boolean[]) => void) {
    this.stop();
    const generation = this.generation;
    let states: boolean[] | undefined;

    const poll = async () => {
      let next: boolean[];
      try {
        const { x, y } = await this.getPointer();
        next = areas.map((area, i) =>
          isInScreenArea(area, x, y, states?.[i] ? AREA_LEAVE_MARGIN : AREA_ENTER_MARGIN)
        );
      } catch {
        next = areas.map(() => true);
      }

      if (generation !== this.generation) {
        return;
      }

      if (!states || next.some((inside, i) => inside !== states![i])) {
        states = next;
        onChange(next);
      }

      this.timer = setTimeout(poll, 100);
    };

    poll();
  }

  public stop() {
    this.generation++;
    if (this.timer) {
      clearTimeout(this.timer);
    }
  }
}
```

Add these public methods to `Backend`.
They are not abstract, so unsupported backends need no changes.

| Method | Base implementation |
| --- | --- |
| `supportsContextualShortcuts(): boolean` | returns `false` |
| `watchWindows(options: { titles: boolean }): Promise<boolean>` | throws an error |
| `unwatchWindows(): Promise<void>` | does nothing |
| `getPointerPosition(): Promise<Vec2>` | returns `screen.getCursorScreenPoint()` |
| `watchPointerAreas(areas: ScreenArea[], onChange: (inside: boolean[]) => void): Promise<void>` | starts a `PointerAreaPoller` using `getPointerPosition()` |
| `unwatchPointerAreas(): Promise<void>` | stops the poller |

`watchWindows()` replaces any previous watch, resolves to `false` if titles were requested but cannot be watched, and then still reports app changes.
A backend reports a change with `this.emit('windowChanged')`, without arguments.
`getPointerPosition()` must use the same coordinate system as `pointerX` and `pointerY` of `getWMInfo()`.

Tests in `test/unit-tests/pointer-area-poller.spec.ts` with a fake `getPointer`: the first result is reported immediately, unchanged results are not reported again, hysteresis applies, an error reports all areas as inside, and nothing is reported after `stop()`.

Done when: the tests pass and the app behaves as before.

### Step 5: Shortcut manager

Goal: rebind shortcuts when the context changes.
No backend reports support yet, so the behavior does not change in this step.

Create `src/main/shortcut-manager.ts`.
Import `Backend` with `import type`, so that unit tests do not load Electron through it.

```ts
export class ShortcutManager {
  private context: WindowContext | null = null;
  private stale = true;
  /** The titles flag of the current watch, or null if windows are not watched. */
  private watchedTitles: boolean | null = null;
  private titlesAvailable = true;
  private areaStates = new Map<string, boolean>();
  private watchedAreas: string[] = [];
  private pauses = new Set<string>();
  private refreshTimer: NodeJS.Timeout | null = null;
  private settleTimer: NodeJS.Timeout | null = null;
  private disposed = false;

  /** Rebinds according to the latest settings and context. */
  public readonly update = createCoalescingRunner(async () => {
    try {
      await this.apply();
    } catch (error) {
      this.onError(error);
    }
  });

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

  public async dispose() {
    this.disposed = true;
    clearTimeout(this.refreshTimer!);
    clearTimeout(this.settleTimer!);
    await this.update();
    await this.backend.unwatchWindows();
    await this.backend.unwatchPointerAreas();
  }

  private invalidate() {
    this.stale = true;
    this.update();
  }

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

    const plan = compute();
    await this.syncPointerWatch(this.pauses.size > 0 ? new Map() : plan.areas);
    await this.bind(alwaysBound, plan.boundTriggers);
  }

  private async bind(uninhibitable: string[], triggers: string[]) {
    await this.backend.setUninhibitableShortcuts(uninhibitable);
    await this.backend.bindShortcuts(triggers);
  }

  /** Returns true if a watch was started or stopped. */
  private async syncWindowWatch(plan: BindingPlan) {
    const wanted = plan.needsWindow ? plan.needsTitles : null;
    if (wanted === this.watchedTitles) {
      return false;
    }

    try {
      if (wanted === null) {
        await this.backend.unwatchWindows();
        this.context = null;
        this.stale = true;
      } else {
        const titles = await this.backend.watchWindows({ titles: wanted });
        this.titlesAvailable = !wanted || titles;
      }
      this.watchedTitles = wanted;
    } catch (error) {
      console.error('Failed to watch windows:', error);
      this.watchedTitles = null;
      this.context = null;
      return false;
    }

    return true;
  }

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

    if (keys.length === 0) {
      await this.backend.unwatchPointerAreas();
      return;
    }

    await this.backend.watchPointerAreas([...areas.values()], (inside) => {
      // Ignore late reports for a previous set of areas.
      if (this.watchedAreas !== keys || inside.length !== keys.length) {
        return;
      }
      keys.forEach((key, i) => this.areaStates.set(key, inside[i]));
      this.update();
    });
  }
}
```

Wire it up in `app.ts`.

- Create the manager in `init()` before the first `bindShortcuts()` call.
- `getShortcuts` returns `{ trigger: this.getTrigger(menu), conditions: menu.conditions }` for each menu, and `this.getToggleShortcutsShortcut()` as `toggle`.
- Move the error notification from step 2 into the `onError` callback.
- `bindShortcuts()` becomes `return this.shortcutManager.update();`, and `applyShortcuts()` is removed.
- Add `setMenuVisible(visible: boolean)`, which calls `setPaused('menu', visible)`.
- Add `refreshShortcuts()`, which calls `refresh()`.
- Call `setPaused()` from Electron's `powerMonitor` events: `suspend` and `resume` for `'suspend'`, `lock-screen` and `unlock-screen` for `'lock'`.
- In `quit()`, await `this.shortcutManager?.dispose()` before `this.backend.deinit()`.

Wire it up in `menu-window.ts`.

- At the start of `show()`, call `this.kando.setMenuVisible(true)`.
- In the timeout callback of `hideWindow()`, call `this.kando.setMenuVisible(false)` after the platform-specific hiding, right before `resolve()`.
- Do not call it at the start of `hideWindow()`, as the window is still visible during the fade-out.
- In `showMenu()`, if no menu was found, call `this.kando.refreshShortcuts()`, as the bindings were outdated.

Tests in `test/unit-tests/shortcut-manager.spec.ts`, with a fake object implementing the used backend methods (cast to `Backend`):

- A menu for app `gimp` is bound only after a `windowChanged` event while `gimp` is focused.
- While paused with `'menu'`, window changes do not rebind, but changed menus do; after unpausing, the new context applies.
- A context read which finishes after pausing is discarded.
- Titles are only watched if a title condition is relevant, and nothing is watched without window conditions.
- If `watchWindows()` resolves to `false`, title conditions are ignored.
- If `watchWindows()` throws, conditional shortcuts stay bound.
- An area report of `false` unbinds the shortcut; pausing stops watching areas without rebinding.
- Without contextual support, all triggers are bound and nothing is watched.

Done when: the tests pass, and `npm run package && npm run test:e2e` passes (on headless Linux, prefix the second command with `xvfb-run -a`).

### Step 6: X11

Files are in [`src/main/backends/linux/x11/`](../src/main/backends/linux/x11/).
The KDE X11 and Cinnamon backends inherit this automatically.

First fix problems in `native/Native.cpp` which matter once `getWMInfo()` runs on every window change.

- `getStringProperty()` results are never freed: initialize the pointer with `nullptr`, return `nullptr` on failure, and `XFree()` every non-null result in all callers.
- `getLongProperty()` must return `0` if the property has no items.
- A window may vanish while being queried, and the default X error handler terminates the process: use the guard below in `getWMInfo()` around the window queries.
- Move the DPI scaling code into `double getScalingFactor(Display*)`.

```cpp
class XErrorGuard {
 public:
  explicit XErrorGuard(Display* display)
      : mDisplay(display)
      , mPrevious(XSetErrorHandler([](Display*, XErrorEvent*) { return 0; })) {}
  ~XErrorGuard() {
    XSync(mDisplay, False);
    XSetErrorHandler(mPrevious);
  }

 private:
  Display*      mDisplay;
  XErrorHandler mPrevious;
};
```

Then add four native methods to `Native.hpp`, `Native.cpp`, and `native/index.ts`.

| Method | Behavior |
| --- | --- |
| `watchWindows(titles: boolean, callback: () => void)` | Stops any previous watch, then starts watching |
| `unwatchWindows()` | Safe to call if not watching |
| `getPointerPosition(): { x: number; y: number }` | Opens one connection on first use and keeps it; uses `XQueryPointer` and `getScalingFactor()` |
| `closePointerConnection()` | Closes this connection, if open |

The watcher uses its own `Display` connection and no thread.

- Members: the `Display*`, a `uv_poll_t*`, the watched `Window`, the titles flag, and a `Napi::FunctionReference` for the callback.
- Start: open the display, get the loop with `napi_get_uv_event_loop()`, `uv_poll_init()` with `ConnectionNumber(display)`, `uv_poll_start()` with `UV_READABLE`, call `XSelectInput(display, root, PropertyChangeMask)`, select the active window, and drain events once.
- Selecting the active window, inside an `XErrorGuard`: deselect the old window with `NoEventMask`, read `_NET_ACTIVE_WINDOW` from the root, and if titles are watched, call `XSelectInput(display, window, PropertyChangeMask)`.
- Draining: `while (XPending(display) > 0)`, read with `XNextEvent()` and handle only `PropertyNotify`.
- On `_NET_ACTIVE_WINDOW` of the root, select the active window again and mark a change.
- On `_NET_WM_NAME` or `WM_NAME` of the watched window, mark a change.
- The poll callback drains all events and calls the JavaScript callback once if something changed.
- Call it with `MakeCallback()` inside a `Napi::HandleScope`.
- Stop: `uv_poll_stop()`, then `uv_close()` and delete the handle in the close callback, close the display, and reset the reference.

Draining with `XPending()` is required: Xlib can read events into its queue during other requests, and the file descriptor then does not become readable again.

In `backend.ts`:

- `supportsContextualShortcuts()` returns `true`.
- `watchWindows()` calls the native method with `() => this.emit('windowChanged')` and returns `true`.
- `unwatchWindows()` and `getPointerPosition()` call the native methods.
- `unwatchPointerAreas()` calls `super` and then `native.closePointerConnection()`.

Add an end-to-end test to [`shortcut-binding.spec.ts`](../test/e2e-tests/shortcut-binding.spec.ts), in its own `test.describe` with its own `test.use`.
Seed one menu with shortcut `Control+Alt+F9` and app condition `kando-e2e-no-such-app`, and a second menu with another name and `Control+Alt+F10`.
Poll until the second shortcut is bound, then expect the first one to be unbound.
Skip the test on Linux, Windows, or macOS as long as that platform is not implemented.

Manual checks on a real X11 session: switching apps binds and unbinds (verify with another program using the shortcut), title changes are detected, events arrive while Kando is otherwise idle, and closing windows quickly does not crash Kando.

Done when: the manual checks and the end-to-end tests pass.

### Step 7: Windows

Files are in [`src/main/backends/windows/`](../src/main/backends/windows/).

In `native/Native.cpp`, move the foreground window lookup including the owner loop of `getWMInfo()` into `HWND getReportedForegroundWindow()` and use it there.
Add `watchWindows(titles: boolean, callback: () => void)` and `unwatchWindows()`.

- Keep a `Napi::ThreadSafeFunction`, the titles flag, and the hooks in static variables, as hook callbacks have no user data.
- `watchWindows()` first calls the unwatch logic, then creates the function with `Napi::ThreadSafeFunction::New(env, callback, "KandoWindowWatcher", 0, 1)`.
- Use `SetWinEventHook()` with `WINEVENT_OUTOFCONTEXT` for `EVENT_SYSTEM_FOREGROUND` and `EVENT_SYSTEM_MINIMIZEEND`, each for all processes.
- Do not use `WINEVENT_SKIPOWNPROCESS`, as the settings window is treated like any other window.
- If titles are watched, hook `EVENT_OBJECT_NAMECHANGE` only for the process of the reported foreground window (`GetWindowThreadProcessId()`), and replace this hook on every foreground change.
- For name changes, ignore everything but `idObject == OBJID_WINDOW`, `idChild == CHILDID_SELF`, and `hwnd == getReportedForegroundWindow()`.
- Report with `NonBlockingCall()`.
- Unwatching unhooks everything and releases the function.
- If the foreground hook cannot be installed, throw a JavaScript error.

The hooks are delivered through the message loop of the calling thread, which is Electron's main thread.

In `backend.ts`, override `supportsContextualShortcuts()`, `watchWindows()`, and `unwatchWindows()` as on X11.
The base `getPointerPosition()` is already correct.
Call `unwatchWindows()` in `deinit()`.

Manual checks: Alt+Tab, clicking the taskbar and desktop, minimizing and restoring, title changes in a browser and a terminal, dialogs of a conditional app, UWP apps, and elevated windows.
Events or app names for elevated windows may be missing; write down what happens.

Done when: the manual checks and the end-to-end tests pass on Windows.

### Step 8: macOS

Files are in [`src/main/backends/macos/`](../src/main/backends/macos/).
Add `watchWindows(titles: boolean, callback: () => void): boolean` and `unwatchWindows()` to the native module.
The file is compiled without ARC, so retain and release objects manually.

- Report changes through a `Napi::ThreadSafeFunction`.
- Observe `NSWorkspaceDidActivateApplicationNotification` on `[[NSWorkspace sharedWorkspace] notificationCenter]` with `addObserverForName:object:queue:usingBlock:` on the main queue.
- Retain the returned observer; on unwatch remove and release it.
- On activation, move the accessibility observer to the new application and report a change.
- If titles are watched and `AXIsProcessTrusted()` is true, create an `AXObserver` for the PID of the frontmost application.
- Call `AXUIElementSetMessagingTimeout(appElement, 0.25f)`, so that a hanging application cannot block Kando.
- Observe `kAXFocusedWindowChangedNotification` on the application element and `kAXTitleChangedNotification` on its `kAXFocusedWindowAttribute` element.
- Add `AXObserverGetRunLoopSource()` to `CFRunLoopGetMain()` with `kCFRunLoopCommonModes`.
- When the focused window changes, move the title notification to the new window and report a change.
- Do the same when a title changes, without moving anything.
- When replacing or removing the observer, remove the run loop source and `CFRelease()` the observer and elements.
- Failures to observe a single application are ignored.
- The method returns `false` if titles were requested and `AXIsProcessTrusted()` is false, else `true`.

In `backend.ts`, override the same methods as on X11, returning the native result from `watchWindows()`.
`getPointerPosition()` stays as in the base class.

Manual checks: switching apps, switching windows of one app, title changes, full-screen spaces, running without Accessibility permission, running without Screen Recording permission, and unbinding after Kando was idle for a long time (App Nap).
Without Screen Recording permission, window titles cannot be read and title conditions never match, which is existing behavior.

Done when: the manual checks and the end-to-end tests pass on macOS.

### Step 9: GNOME Shell extension

These changes belong to the separate [Kando GNOME Shell integration](https://github.com/kando-menu/gnome-shell-integration) repository.
Extend `DBUS_INTERFACE` in `extension.js` as follows and implement the methods.

| Member | Signature | Behavior |
| --- | --- | --- |
| `WatchWindows` | in `b` titles | Watches focus and, if requested, titles |
| `UnwatchWindows` | | Disconnects all window signals |
| `WatchPointerAreas` | in `a(iiii)` areas, in `i` enterMargin, in `i` leaveMargin | Each area is `xMin, yMin, xMax, yMax` |
| `UnwatchPointerAreas` | | Removes all timers and idle watches |
| `WindowChanged` | signal | Focus or title changed |
| `PointerAreasChanged` | signal `ab` | Whether the pointer is inside each area |
| `Enabled` | signal | Emitted at the end of `enable()` |

- Both watch methods first call their unwatch counterpart.
- Windows: connect to `notify::focus-window` of `global.display`; with titles, also to `notify::title` and `notify::wm-class` of the focused window, and move these on focus changes.
- Move the pointer position computation of `GetWMInfo()`, including monitor and text scaling, into a helper method used by both.
- Areas: poll every 100 ms with `GLib.timeout_add()`, applying `leaveMargin` to areas which were inside and `enterMargin` to all others.
- Emit `PointerAreasChanged` after the first poll and then only if a value changes.
- Idle: with `global.backend.get_core_idle_monitor()` (or the existing `this._backend`), stop the timer using `add_idle_watch(5000, ...)` and restart it with `add_user_active_watch(...)`.
- `disable()` must call both unwatch methods.
- Check that signals without arguments and the idle monitor work on all GNOME versions listed in `metadata.json`.
- Add a changelog entry and increase `version-name`.

Manual checks with `gdbus monitor --session --dest org.gnome.Shell --object-path /org/gnome/shell/extensions/KandoIntegration`: each signal fires as described, nothing is emitted after unwatching, and locking and unlocking emits `Enabled`.

Done when: the manual checks pass in a Wayland session.

### Step 10: GNOME backend

Files: the [GNOME backend](../src/main/backends/linux/gnome/wayland/backend.ts) and `backend.ts`.

- `supportsContextualShortcuts()` returns whether `typeof this.interface.WatchWindows === 'function'`, so older extensions keep today's behavior.
- Only if supported, subscribe in `init()` to the three new signals with `$subscribe()`.
- `watchWindows()` calls `WatchWindows(titles)` and returns `true`; `WindowChanged` emits `windowChanged`.
- `watchPointerAreas()` stores the callback and calls `WatchPointerAreas()` with rounded bounds, using `-1000000000` and `1000000000` for missing minimum and maximum bounds, plus both margins.
- `PointerAreasChanged` passes its array to the stored callback.
- `unwatchPointerAreas()` clears the callback and calls `UnwatchPointerAreas()`.
- On `Enabled`, repeat the active watches with the stored arguments, call `resyncShortcuts()`, and emit `windowChanged`.
- All D-Bus calls fail while the screen is locked: log such errors in `onShortcutsChanged()`, but still throw `ShortcutBindingError` for rejected shortcuts.
- In `deinit()`, unwatch both and then unbind, ignoring errors.

Add this method to `Backend`.

```ts
/** Binds all shortcuts again, if the system has lost track of them. */
protected async resyncShortcuts() {
  const effective = this.getEffectiveShortcuts();
  const unbind = this.queueShortcutUpdate(
    this.boundShortcuts, this.boundShortcuts, [], effective);
  const bind = this.queueShortcutUpdate(
    this.boundShortcuts, this.boundShortcuts, effective, []);
  await Promise.all([unbind, bind]);
}
```

Manual checks: the X11 checks in a GNOME Wayland session, locking and unlocking, an older extension version, screen areas with fractional and text scaling, and fast app switching.
The extension stores the bound shortcuts in its settings on every change; only optimize this if it shows up in measurements.

Done when: the manual checks pass.

### Step 11: Validation

On each platform, check the following.

- Another application receives a shortcut while Kando has released it.
- Fast app switching ends in the correct state.
- Suspend and resume keep working.
- All "same shortcut" behaviors still work while a menu is open.
- The toggle-shortcuts shortcut and the tray entry still work, also while some shortcuts are released.
- Screen areas work on multiple monitors with different scaling.
- Changing conditions in the settings takes effect immediately.

Measure CPU usage and wakeups of all Kando processes, and of GNOME Shell where relevant, over several minutes of idle time and of normal use.
Compare three menu configurations: without conditions, with app and title conditions, and with screen area conditions.
Use `powertop` on Linux, Activity Monitor on macOS, and Process Explorer on Windows.
If the difference is measurable, discuss a setting before adding one.

### Step 12: Documentation

- Add an entry under `:tada: Added` of the unreleased section in [`changelog.md`](changelog.md), naming the supported platforms, the required GNOME extension version, and the screen area limitation.
- State in [`mouse-shortcuts-plan.md`](mouse-shortcuts-plan.md) what was implemented.
- Update the introduction of this document.

## Relation to mouse shortcuts

A future native mouse hook can receive the list of gestures which are active in the current context.
It then does not need to evaluate conditions or regexes itself, except that screen areas remain subject to the same staleness unless checked natively.
