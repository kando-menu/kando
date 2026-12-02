// SPDX-FileCopyrightText: Alex <alex.castillog33@gmail.com>
// SPDX-License-Identifier: MIT

import fs from 'fs-extra';
import os from 'node:os';
import path from 'node:path';
import { expect } from 'chai';

import { MENU_SETTINGS_SCHEMA, MenuSettings } from '../../src/common/settings-schemata';
import { Settings } from '../../src/main/settings';
import { getCurrentMenuIndex } from '../../src/main/utils/current-menu-index';

describe('current menu selection', () => {
  let directory: string;
  let settings: Settings<MenuSettings>;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kando-current-menu-'));
    const root = {
      type: 'root',
      icon: 'home',
      iconTheme: 'material-symbols-rounded',
      children: [],
    };
    settings = new Settings({
      name: 'menus',
      file: 'menus.json',
      directory,
      defaults: () =>
        MENU_SETTINGS_SCHEMA.parse({
          menus: [
            { root: { ...root, name: 'Other' } },
            { root: { ...root, name: 'Tools' }, shortcut: 'F6', shortcutID: 'tools-a' },
            { root: { ...root, name: 'Tools' }, shortcut: 'F7', shortcutID: 'tools-b' },
          ],
        }),
      load: (content) => ({
        settings: MENU_SETTINGS_SCHEMA.parse(content),
        didMigration: false,
      }),
    });
  });

  afterEach(() => {
    settings?.close();
    fs.removeSync(directory);
  });

  it('selects the last opened menu when names match', () => {
    const menus = settings.get('menus');
    expect(getCurrentMenuIndex(menus, menus[2])).to.equal(2);
  });

  it('matches the name and opening bindings after settings are saved', () => {
    const lastMenu = settings.get('menus')[2];
    const menus = structuredClone(settings.getMutable('menus'));
    menus[2].hoverMode = true;
    settings.set({ menus });

    expect(settings.get('menus')[2]).not.to.equal(lastMenu);
    expect(getCurrentMenuIndex(settings.get('menus'), lastMenu)).to.equal(2);
  });

  it('falls back to the name after the opening bindings change', () => {
    const lastMenu = settings.get('menus')[2];
    const [other, , tools] = structuredClone(settings.getMutable('menus'));
    tools.shortcut = 'F8';
    tools.shortcutID = 'tools-new';
    settings.set({ menus: [other, tools] });

    expect(getCurrentMenuIndex(settings.get('menus'), lastMenu)).to.equal(1);
  });

  it('defaults to the first menu when no matching menu exists', () => {
    const lastMenu = settings.get('menus')[0];
    settings.set({ menus: settings.getMutable('menus').slice(1) });

    expect(getCurrentMenuIndex(settings.get('menus'), lastMenu)).to.equal(0);
    expect(getCurrentMenuIndex(settings.get('menus'))).to.equal(0);
  });
});
