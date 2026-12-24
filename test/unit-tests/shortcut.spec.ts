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
  formatKeyCodesForDisplay,
  formatShortcutForDisplay,
  parseDisplayedKeyCodes,
} from '../../src/common/shortcut';

describe('formatShortcutForDisplay', () => {
  it('should use native symbols for macOS modifiers', () => {
    expect(formatShortcutForDisplay('Control+Option+Command+Shift+A', true)).to.equal(
      '⌃⌥⌘⇧A'
    );
  });

  it('should normalize accelerator modifier aliases for display', () => {
    expect(formatShortcutForDisplay('Ctrl+Alt+Meta+Space', true)).to.equal('⌃⌥⌘Space');
    expect(formatShortcutForDisplay('CmdOrCtrl+P', true)).to.equal('⌘P');
  });

  it('should leave shortcuts unchanged on other platforms', () => {
    expect(formatShortcutForDisplay('Control+Alt+A', false)).to.equal('Control+Alt+A');
  });
});

describe('formatKeyCodesForDisplay', () => {
  it('should use the macOS names for the Alt and Meta keys', () => {
    expect(formatKeyCodesForDisplay('ControlLeft+AltLeft+MetaRight+KeyC', true)).to.equal(
      'ControlLeft+OptionLeft+CommandRight+KeyC'
    );
  });

  it('should leave shortcuts unchanged on other platforms', () => {
    expect(formatKeyCodesForDisplay('AltLeft+MetaLeft+KeyC', false)).to.equal(
      'AltLeft+MetaLeft+KeyC'
    );
  });
});

describe('parseDisplayedKeyCodes', () => {
  it('should restore the original key codes', () => {
    const shortcut = 'ShiftLeft+AltLeft+AltRight+MetaLeft+MetaRight+KeyC';
    expect(parseDisplayedKeyCodes(formatKeyCodesForDisplay(shortcut, true))).to.equal(
      shortcut
    );
  });

  it('should ignore the case and keep incomplete names', () => {
    expect(parseDisplayedKeyCodes('commandleft+OPTIONRIGHT+KeyC')).to.equal(
      'Metaleft+AltRIGHT+KeyC'
    );
    expect(parseDisplayedKeyCodes('Option+KeyC')).to.equal('Option+KeyC');
  });
});
