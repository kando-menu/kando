//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import {
  IconTheme,
  IconThemeRegistry,
} from '../../src/common/icon-themes/icon-theme-registry';

describe('IconThemeRegistry.listAllIcons', () => {
  const listTheme = (...icons: string[]) =>
    ({
      iconPickerInfo: {
        type: 'list',
        listIcons: (searchTerm) => icons.filter((icon) => icon.includes(searchTerm)),
      },
    }) as IconTheme;

  let registry: IconThemeRegistry;

  const search = (searchTerm: string) =>
    registry.listAllIcons(searchTerm).map(({ icon, theme }) => `${theme}/${icon}`);

  beforeEach(() => {
    registry = new IconThemeRegistry();
    registry['iconThemes'] = new Map([
      ['first', listTheme('home', 'home-work', 'add-home')],
      ['base64', { iconPickerInfo: { type: 'base64' } } as IconTheme],
      ['second', listTheme('home', 'star')],
    ]);
  });

  it('sorts the icons of all themes alphabetically without a search term', () => {
    expect(search('')).to.deep.equal([
      'first/add-home',
      'first/home',
      'second/home',
      'first/home-work',
      'second/star',
    ]);
  });

  it('puts the best matches of all themes first', () => {
    expect(search('home')).to.deep.equal([
      'first/home',
      'second/home',
      'first/home-work',
      'first/add-home',
    ]);
  });

  it('returns nothing if no theme has a matching icon', () => {
    expect(search('unknown')).to.deep.equal([]);
  });
});
