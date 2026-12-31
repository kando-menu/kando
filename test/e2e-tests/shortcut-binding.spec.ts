//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import fs from 'fs';
import path from 'path';

import type { MenuV2 } from '../../src/common/settings-schemata';
import { expect, test } from './fixtures';
import { simpleMenus, simpleSeed } from './simple-menus';

const OLD_SHORTCUT = 'Control+Alt+F9';
const NEW_SHORTCUT = 'Control+Alt+F10';

test.use({
  seed: { ...simpleSeed, menus: [{ ...simpleMenus[0], shortcut: OLD_SHORTCUT }] },
});

test('a shortcut changed while a menu is open gets bound', async ({ kando }) => {
  await expect.poll(() => kando.isShortcutBound(OLD_SHORTCUT)).toBe(true);

  await kando.openMenu('E2E Menu');

  const settings = (await kando.readSettingsFile()) as { menus: MenuV2[] };
  settings.menus[0].shortcut = NEW_SHORTCUT;
  fs.writeFileSync(
    path.join(kando.configDirectory, 'menus.json'),
    JSON.stringify(settings, null, 2)
  );

  await expect
    .poll(() =>
      kando.settingsWindow.evaluate(
        async () => (await window.commonAPI.menuSettings.get()).menus[0].shortcut
      )
    )
    .toBe(NEW_SHORTCUT);
  await expect(kando.menuWindow.locator('.menu-node.type-root')).toHaveCount(1);

  await kando.menuWindow.keyboard.press('Escape');
  await kando.waitForMenuHidden();

  await expect.poll(() => kando.isShortcutBound(NEW_SHORTCUT)).toBe(true);
  expect(await kando.isShortcutBound(OLD_SHORTCUT)).toBe(false);
  expect(kando.errors).toEqual([]);
});

test.describe('conditional shortcuts', () => {
  test.skip(process.platform !== 'win32', 'Not implemented on this platform yet.');

  test.use({
    seed: {
      ...simpleSeed,
      menus: [
        {
          ...simpleMenus[0],
          shortcut: OLD_SHORTCUT,
          conditions: { appName: 'kando-e2e-no-such-app' },
        },
        {
          root: { ...simpleMenus[0].root, name: 'E2E Menu 2' },
          shortcut: NEW_SHORTCUT,
        },
      ],
    },
  });

  test('a shortcut whose conditions cannot match is not bound', async ({ kando }) => {
    // Both shortcuts are bound at once, so this one tells that the decision has been made.
    await expect.poll(() => kando.isShortcutBound(NEW_SHORTCUT)).toBe(true);
    expect(await kando.isShortcutBound(OLD_SHORTCUT)).toBe(false);
    expect(kando.errors).toEqual([]);
  });
});
