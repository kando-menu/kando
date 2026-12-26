//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: tncraft2011-webdeveloper
// SPDX-License-Identifier: MIT

import { matchSorter } from 'match-sorter';

import { WindowWithAPIs } from '../common-window-api';
declare const window: WindowWithAPIs;

import { IconTheme } from './icon-theme-registry';

/**
 * This class implements an icon theme for the SF Symbols which are shipped with macOS.
 * The symbols are rendered by the host process when they are used for the first time.
 */
export class SFSymbolsTheme implements IconTheme {
  /** This caches the data URLs of all symbols which have been requested so far. */
  private symbolCache: Map<string, Promise<string>> = new Map();

  /**
   * Creates a new SFSymbolsTheme.
   *
   * @param iconNames The names of all available symbols.
   */
  constructor(private iconNames: Array<string>) {}

  /** Returns a human-readable name of the icon theme. */
  get name() {
    return 'SF Symbols';
  }

  /**
   * Creates a div element that contains the icon with the given name.
   *
   * @param icon One of the icons returned by `listIcons`.
   * @returns A div element that contains the icon.
   */
  createIcon(icon: string) {
    if (!this.iconNames.includes(icon)) {
      return null;
    }

    const containerDiv = document.createElement('div');
    containerDiv.classList.add('icon-container');

    // The symbols are monochrome images. We use them as a mask so that they are drawn in
    // the current text color, just like the icons of the font-based icon themes.
    const iconDiv = document.createElement('div');
    iconDiv.style.width = '75%';
    iconDiv.style.height = '75%';
    containerDiv.appendChild(iconDiv);

    if (!this.symbolCache.has(icon)) {
      this.symbolCache.set(icon, window.commonAPI.getSFSymbol(icon));
    }

    this.symbolCache.get(icon).then((url) => {
      iconDiv.style.mask = `url("${url}") center / contain no-repeat`;
      iconDiv.style.backgroundColor = 'currentColor';
    });

    return containerDiv;
  }

  /** Returns information about the icon picker for this icon theme. */
  get iconPickerInfo() {
    return {
      type: 'list' as const,
      usesTextColor: true,
      listIcons: (searchTerm: string) => matchSorter(this.iconNames, searchTerm),
    };
  }
}
