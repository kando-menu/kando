//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { EventEmitter } from 'events';
import { expect } from 'chai';

import type { Backend } from '../../src/main/backends/backend';
import { ShortcutManager } from '../../src/main/shortcut-manager';
import { ScreenArea } from '../../src/main/utils/menu-conditions';
import { ShortcutCandidate } from '../../src/main/utils/shortcut-bindings';

/** Implements the backend methods which the ShortcutManager uses. */
class FakeBackend extends EventEmitter {
  public contextual = true;
  public appName = 'firefox';
  public windowName = '';
  public titlesSupported = true;
  public failToWatchWindows = false;
  public failToWatchAreas = false;
  public bound: string[] = [];
  public titleWatch: boolean | null = null;
  public areaCallback: ((inside: boolean[]) => void) | null = null;

  /** If set, getWMInfo() does not resolve before this function is called. */
  public releaseWMInfo: (() => void) | null = null;
  public delayWMInfo = false;

  public supportsContextualShortcuts() {
    return this.contextual;
  }

  public async getWMInfo() {
    const { appName, windowName } = this;
    if (this.delayWMInfo) {
      await new Promise<void>((resolve) => (this.releaseWMInfo = resolve));
    }
    return { appName, windowName };
  }

  public async watchWindows({ titles }: { titles: boolean }) {
    if (this.failToWatchWindows) {
      throw new Error('Not supported');
    }
    this.titleWatch = titles;
    return !titles || this.titlesSupported;
  }

  public async unwatchWindows() {
    this.titleWatch = null;
  }

  public async watchPointerAreas(
    areas: ScreenArea[],
    onChange: (inside: boolean[]) => void
  ) {
    if (this.failToWatchAreas) {
      throw new Error('Not supported');
    }
    this.areaCallback = onChange;
  }

  public async unwatchPointerAreas() {
    this.areaCallback = null;
  }

  public async setUninhibitableShortcuts() {}

  public async bindShortcuts(shortcuts: string[]) {
    this.bound = shortcuts;
  }

  public focus(appName: string, windowName = '') {
    this.appName = appName;
    this.windowName = windowName;
    this.emit('windowChanged');
  }
}

/** Waits until all delayed reads after a window change are done. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 350));

const gimpMenu = { trigger: 'A', conditions: { appName: 'gimp' } };

describe('ShortcutManager', () => {
  let backend: FakeBackend;
  let manager: ShortcutManager;
  let menus: ShortcutCandidate[];
  let errors: unknown[];
  let originalError: typeof console.error;

  beforeEach(() => {
    backend = new FakeBackend();
    menus = [gimpMenu];
    errors = [];
    originalError = console.error;
    console.error = () => {};
    manager = new ShortcutManager(
      backend as unknown as Backend,
      () => ({ menus, toggle: '' }),
      (error) => errors.push(error)
    );
  });

  afterEach(async () => {
    await manager.dispose();
    console.error = originalError;
    expect(errors).to.deep.equal([]);
  });

  it('should bind a shortcut once its app is focused', async () => {
    await manager.update();
    expect(backend.bound).to.deep.equal([]);

    backend.focus('gimp');
    await settle();
    expect(backend.bound).to.deep.equal(['A']);
  });

  it('should freeze the context while paused', async () => {
    await manager.update();
    manager.setPaused('menu', true);
    backend.focus('gimp');
    await settle();
    expect(backend.bound).to.deep.equal([]);

    // Changed menus are still applied.
    menus = [gimpMenu, { trigger: 'B' }];
    await manager.update();
    expect(backend.bound).to.deep.equal(['B']);

    manager.setPaused('menu', false);
    await settle();
    expect(backend.bound).to.deep.equal(['A', 'B']);
  });

  it('should discard a context which is read while pausing', async () => {
    backend.delayWMInfo = true;
    backend.appName = 'gimp';
    const update = manager.update();
    await new Promise((resolve) => setTimeout(resolve, 10));

    backend.delayWMInfo = false;
    manager.setPaused('menu', true);
    backend.releaseWMInfo();
    await update;

    // The context is unknown, so everything stays bound.
    backend.appName = 'firefox';
    expect(backend.bound).to.deep.equal(['A']);

    manager.setPaused('menu', false);
    await settle();
    expect(backend.bound).to.deep.equal([]);
  });

  it('should only watch what is required', async () => {
    menus = [{ trigger: 'A' }];
    await manager.update();
    expect(backend.titleWatch).to.be.null;

    menus = [{ trigger: 'A', conditions: { appName: 'gimp', windowName: 'x' } }];
    await manager.update();
    expect(backend.titleWatch).to.be.false;

    backend.focus('gimp');
    await settle();
    expect(backend.titleWatch).to.be.true;
  });

  it('should read the context again if titles have to be watched', async () => {
    backend.appName = 'gimp';
    backend.windowName = 'old';
    await manager.update();

    // The title changes while it is not watched yet.
    backend.windowName = 'new';
    menus = [{ trigger: 'A', conditions: { appName: 'gimp', windowName: 'new' } }];
    await manager.update();
    expect(backend.bound).to.deep.equal(['A']);
  });

  it('should ignore title conditions if titles cannot be watched', async () => {
    backend.titlesSupported = false;
    menus = [{ trigger: 'A', conditions: { windowName: 'x' } }];
    await manager.update();

    expect(backend.bound).to.deep.equal(['A']);
  });

  it('should keep shortcuts bound if windows cannot be watched', async () => {
    backend.failToWatchWindows = true;
    await manager.update();

    expect(backend.bound).to.deep.equal(['A']);
  });

  it('should unbind a shortcut if the pointer leaves its screen area', async () => {
    menus = [{ trigger: 'A', conditions: { screenArea: { xMax: 10 } } }];
    await manager.update();
    expect(backend.bound).to.deep.equal(['A']);

    backend.areaCallback([false]);
    await manager.update();
    expect(backend.bound).to.deep.equal([]);

    // Pausing stops watching, but does not rebind.
    manager.setPaused('menu', true);
    await manager.update();
    expect(backend.areaCallback).to.be.null;
    expect(backend.bound).to.deep.equal([]);
  });

  it('should keep shortcuts bound if screen areas cannot be watched', async () => {
    menus = [{ trigger: 'A', conditions: { screenArea: { xMax: 10 } } }];
    await manager.update();
    backend.areaCallback([false]);
    await manager.update();

    backend.failToWatchAreas = true;
    menus = [{ trigger: 'A', conditions: { screenArea: { xMax: 20 } } }];
    await manager.update();
    expect(backend.bound).to.deep.equal(['A']);
  });

  it('should bind everything without contextual support', async () => {
    backend.contextual = false;
    menus = [gimpMenu, { trigger: 'B', conditions: { screenArea: { xMax: 10 } } }];
    await manager.update();

    expect(backend.bound).to.deep.equal(['A', 'B']);
    expect(backend.titleWatch).to.be.null;
    expect(backend.areaCallback).to.be.null;
  });
});
