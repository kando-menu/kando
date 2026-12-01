//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import { migrateToMenuItemV2 } from '../../src/main/settings/menu-settings';

describe('menu settings migration to V2', () => {
  const originalPlatform = Object.getOwnPropertyDescriptor(process, 'platform')!;

  afterEach(() => {
    Object.defineProperty(process, 'platform', originalPlatform);
  });

  for (const [platform, hotkey] of [
    ['darwin', 'MetaLeft+KeyV'],
    ['linux', 'ControlLeft+KeyV'],
    ['win32', 'ControlLeft+KeyV'],
  ]) {
    it(`migrates the paste shortcut for ${platform}`, () => {
      Object.defineProperty(process, 'platform', { value: platform });

      const item = migrateToMenuItemV2({
        type: 'text',
        name: 'Paste Text',
        icon: 'content_paste',
        iconTheme: 'material-symbols-rounded',
        data: { text: 'Hello' },
      });

      expect(item.selectWorkflow?.actions).to.deep.include({
        type: 'simulate-hotkey',
        hotkey,
      });
    });
  }
});
