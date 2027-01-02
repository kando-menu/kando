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
  getDisplayedCursorPosition,
  normalizeShortcut,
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

describe('getDisplayedCursorPosition', () => {
  it('should move the cursor if a name before it was replaced', () => {
    const position = getDisplayedCursorPosition(
      'AltLeft+KeyC',
      'OptionLeft+KeyC',
      'AltLeft'.length
    );
    expect(position).to.equal('OptionLeft'.length);
  });

  it('should ignore names which were not replaced', () => {
    // Invalid shortcuts are not normalized, so the lowercase name is displayed as typed.
    const input = 'AltLeft+metaleft+foo';
    const displayed = formatKeyCodesForDisplay(input, true);
    expect(displayed).to.equal('OptionLeft+metaleft+foo');
    expect(getDisplayedCursorPosition(input, displayed, input.length)).to.equal(
      displayed.length
    );
  });

  it('should not move the cursor if the names cannot be compared', () => {
    expect(
      getDisplayedCursorPosition('Meta Left+AltLeft+KeyC', 'MetaLeft+AltLeft+KeyC', 17)
    ).to.equal(17);
  });

  it('should not move the cursor if a name after it was replaced', () => {
    expect(getDisplayedCursorPosition('KeyC+MetaLeft', 'KeyC+CommandLeft', 2)).to.equal(
      2
    );
  });

  it('should not move the cursor if no name was replaced', () => {
    // This happens if a space is deleted which is then added again by the formatting.
    expect(getDisplayedCursorPosition("'KeyC', }", "'KeyC', }, ", 9)).to.equal(9);
    expect(getDisplayedCursorPosition('AltLeft', 'AltLeft', 7)).to.equal(7);
    expect(getDisplayedCursorPosition('AltLeft ', 'AltLeft', 7)).to.equal(7);
  });
});

describe('normalizeShortcut', () => {
  it('should treat all names of the macOS modifiers as equal', () => {
    const expected = 'Control+Alt+Shift+Meta+Q';
    expect(normalizeShortcut('Shift+Control+Alt+Meta+Q', true)).to.equal(expected);
    expect(normalizeShortcut('Shift+Control+Option+Command+Q', true)).to.equal(expected);
    expect(normalizeShortcut('Ctrl+Shift+Option+Cmd+Q', true)).to.equal(expected);
  });

  it('should ignore the order of the modifiers on all platforms', () => {
    expect(normalizeShortcut('Shift+Control+A', false)).to.equal('Control+Shift+A');
    expect(normalizeShortcut('Control+Shift+A', false)).to.equal('Control+Shift+A');
  });

  it('should not change the macOS names on other platforms', () => {
    expect(normalizeShortcut('Command+A', false)).to.equal('Command+A');
    expect(normalizeShortcut('Option+A', false)).to.equal('Option+A');
  });

  it('should keep different shortcuts different', () => {
    expect(normalizeShortcut('Alt+A', true)).to.not.equal(
      normalizeShortcut('Meta+A', true)
    );
    expect(normalizeShortcut('Alt+A', true)).to.not.equal(
      normalizeShortcut('Alt+B', true)
    );
  });

  it('should keep shortcuts without modifiers and empty shortcuts', () => {
    expect(normalizeShortcut('F5', true)).to.equal('F5');
    expect(normalizeShortcut('', true)).to.equal('');
  });
});
