// SPDX-FileCopyrightText: Kando contributors
// SPDX-License-Identifier: MIT

import { expect } from 'chai';
import {
  EXPORTED_MENU_SCHEMA,
  MENU_SETTINGS_SCHEMA,
  MENU_ITEM_SCHEMA,
} from '../../src/common/settings-schemata';

describe('icon styles', () => {
  const item = {
    type: 'button',
    name: 'Favorite',
    icon: 'star',
    iconTheme: 'material-symbols-rounded',
  };
  const iconStyle = { scale: 92, offsetX: -2, offsetY: 4, color: '#AAbb00' };

  it('preserves optional styles on nested menu items, exported menus and collections', () => {
    const root = {
      ...item,
      type: 'root',
      iconStyle: { color: 'brand' },
      iconTheme: 'simple-icons',
      icon: 'github',
      children: [
        item,
        { ...item, type: 'submenu', iconStyle, children: [{ ...item, iconStyle }] },
      ],
    };
    const settings = MENU_SETTINGS_SCHEMA.parse({
      menus: [{ root }],
      collections: [{ ...item, iconStyle }],
    });
    expect(settings.collections[0].iconStyle).to.deep.equal(iconStyle);
    const exported = EXPORTED_MENU_SCHEMA.parse({ menu: settings.menus[0] });
    expect(exported.menu.root).to.deep.equal(root);
  });

  it('rejects invalid colors and out-of-range adjustments', () => {
    for (const invalid of [
      { scale: 0 },
      { scale: 151 },
      { offsetX: -26 },
      { offsetY: 26 },
      { color: 'url(foo)' },
      { color: '#12345z' },
    ]) {
      expect(
        MENU_ITEM_SCHEMA.safeParse({ ...item, iconStyle: invalid }).success
      ).to.equal(false);
    }
  });
});
