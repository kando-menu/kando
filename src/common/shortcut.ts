//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

const MAC_MODIFIER_SYMBOLS = new Map([
  ['Command', '⌘'],
  ['Cmd', '⌘'],
  ['CommandOrControl', '⌘'],
  ['CmdOrCtrl', '⌘'],
  ['Meta', '⌘'],
  ['Option', '⌥'],
  ['Alt', '⌥'],
  ['Control', '⌃'],
  ['Ctrl', '⌃'],
  ['Shift', '⇧'],
]);

/**
 * Formats a shortcut for display without changing the accelerator used for binding it.
 *
 * @param shortcut The accelerator string to format.
 * @param useMacSymbols Whether macOS keyboard symbols should be used.
 * @returns The formatted shortcut.
 */
export function formatShortcutForDisplay(
  shortcut: string,
  useMacSymbols: boolean
): string {
  if (!useMacSymbols) {
    return shortcut;
  }

  return shortcut
    .split('+')
    .map((part) => MAC_MODIFIER_SYMBOLS.get(part) || part)
    .join('');
}

/**
 * Formats a shortcut made of key codes (e.g. "MetaLeft+KeyC") for display. On macOS, the
 * Alt and Meta keys are called Option and Command, so "CommandLeft+KeyC" is shown there.
 *
 * @param shortcut The key codes joined by "+".
 * @param useMacNames Whether the macOS names of the modifier keys should be used.
 * @returns The formatted shortcut.
 */
export function formatKeyCodesForDisplay(shortcut: string, useMacNames: boolean): string {
  if (!useMacNames) {
    return shortcut;
  }

  return shortcut
    .split('+')
    .map((part) =>
      part
        .replace(/^Alt(Left|Right)$/, 'Option$1')
        .replace(/^Meta(Left|Right)$/, 'Command$1')
    )
    .join('+');
}

/**
 * This is the inverse of formatKeyCodesForDisplay(). It replaces the macOS names of the
 * modifier keys by the actual key codes. The case is ignored, as users may type the
 * names.
 *
 * @param shortcut The shortcut as displayed or typed by the user.
 * @returns The shortcut using the actual key codes.
 */
export function parseDisplayedKeyCodes(shortcut: string): string {
  return shortcut
    .split('+')
    .map((part) =>
      part
        .replace(/^option(left|right)$/i, 'Alt$1')
        .replace(/^command(left|right)$/i, 'Meta$1')
    )
    .join('+');
}

/**
 * If the user types a key code like "AltLeft" on macOS, it is replaced by the longer
 * "OptionLeft". This method computes where the text cursor has to be placed afterwards.
 * If no name was replaced, the cursor position is not changed.
 *
 * @param input The text as typed by the user.
 * @param displayed The text which is displayed instead.
 * @param cursor The cursor position in the typed text.
 * @param useMacNames Whether the macOS names of the modifier keys are used.
 * @returns The cursor position in the displayed text.
 */
export function getDisplayedCursorPosition(
  input: string,
  displayed: string,
  cursor: number,
  useMacNames: boolean
): number {
  if (!useMacNames || input === displayed) {
    return cursor;
  }

  let offset = 0;
  for (const match of input.matchAll(/\b(Alt|Meta)(?:Left|Right)\b/gi)) {
    if (match.index + match[1].length <= cursor) {
      const macName = match[1].toLowerCase() === 'alt' ? 'Option' : 'Command';
      offset += macName.length - match[1].length;
    }
  }

  return cursor + offset;
}
