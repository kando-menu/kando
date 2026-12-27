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

/** On macOS, the Alt and Meta keys are called Option and Command. */
export const MAC_KEY_NAMES = new Map([
  ['Alt', 'Option'],
  ['Meta', 'Command'],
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
      part.replace(/^(Alt|Meta)(?=(Left|Right)$)/, (name) => MAC_KEY_NAMES.get(name))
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
 * @returns The cursor position in the displayed text.
 */
export function getDisplayedCursorPosition(
  input: string,
  displayed: string,
  cursor: number
): number {
  const names = /\b(Alt|Option|Meta|Command)(?:Left|Right)\b/gi;
  const inputNames = Array.from(input.matchAll(names));
  const displayedNames = Array.from(displayed.matchAll(names));

  // The names can only be compared one by one if both texts contain the same number of
  // them. This is not the case if "Alt Left" was changed to "AltLeft", for example.
  if (inputNames.length !== displayedNames.length) {
    return cursor;
  }

  let offset = 0;
  inputNames.forEach((match, index) => {
    if (match.index + match[1].length <= cursor) {
      offset += displayedNames[index][0].length - match[0].length;
    }
  });

  return cursor + offset;
}

/** Some modifiers have several names. This maps them to a single one. */
const MODIFIER_ALIASES = new Map([
  ['Ctrl', 'Control'],
  ['Super', 'Meta'],
]);

/**
 * These names are only equivalent on macOS. On GNOME, for instance, Command is bound as
 * Control.
 */
const MAC_MODIFIER_ALIASES = new Map([
  ...MODIFIER_ALIASES,
  ['Option', 'Alt'],
  ['Cmd', 'Meta'],
  ['Command', 'Meta'],
]);

const MODIFIER_ORDER = ['Control', 'Alt', 'AltGr', 'Shift', 'Meta'];

/**
 * The same shortcut can be written in different ways: "Shift+Alt+A" and "Option+Shift+A"
 * describe the same keys on macOS. This method returns the same string for all of them,
 * so that shortcuts can be compared. The result is a valid accelerator as well.
 *
 * @param shortcut The accelerator string to normalize.
 * @param isMac Whether the macOS names for the modifiers should be considered.
 * @returns The accelerator with unique modifier names in a fixed order.
 */
export function normalizeShortcut(shortcut: string, isMac: boolean): string {
  const aliases = isMac ? MAC_MODIFIER_ALIASES : MODIFIER_ALIASES;
  const parts = shortcut.split('+').map((part) => aliases.get(part) || part);
  const modifiers = MODIFIER_ORDER.filter((modifier) => parts.includes(modifier));
  const others = parts.filter((part) => !MODIFIER_ORDER.includes(part));

  return [...modifiers, ...others].join('+');
}
