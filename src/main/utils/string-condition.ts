//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: RubberDuck-OpenSourceTeam <https://github.com/RubberDuck-OpenSourceTeam>
// SPDX-License-Identifier: MIT

/**
 * Tests if a given value matches a given condition. If the condition is empty, it always
 * matches. Otherwise, the condition can be either a string or a regex. If it's a string,
 * we check if the value includes the condition (ignoring case). If it's a regex, we test
 * the value against the regex.
 *
 * A condition is only treated as a regex if it has the form '/pattern/flags' and the
 * regex engine accepts the pattern and the flags. Everything else, for instance a path
 * like '/home/zel/Downloads', is treated as a plain string.
 *
 * @param condition The condition to test against.
 * @param value The value to test.
 * @returns True if the value matches the condition, false otherwise.
 */
export function testStringCondition(condition: string, value: string): boolean {
  if (!condition) {
    return true;
  }

  // If condition starts with / it may be a regex. For this we need to extract the pattern
  // from the middle and the flags from the end of the string.
  if (condition.startsWith('/')) {
    const match = condition.match(/^\/(.*)\/([a-z]*)$/);

    if (match) {
      try {
        return new RegExp(match[1], match[2]).test(value);
      } catch {
        // Not a valid regex or invalid flags. Fall through to the text match.
      }
    }
  }

  return value.toLowerCase().includes(condition.toLowerCase());
}
