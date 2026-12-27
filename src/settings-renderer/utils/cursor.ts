//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { getDisplayedCursorPosition } from '../../common/shortcut';

/**
 * React moves the cursor to the end of an input field if the displayed text differs from
 * the typed text. This method stores the current selection and restores it after the
 * field has been updated. Call it in the onChange handler, before setting the new value.
 *
 * @param field The input field which is about to be updated.
 */
export function restoreCursorAfterUpdate(field: HTMLInputElement | HTMLTextAreaElement) {
  const { value: input, selectionStart, selectionEnd } = field;

  setTimeout(() => {
    field.setSelectionRange(
      getDisplayedCursorPosition(input, field.value, selectionStart),
      getDisplayedCursorPosition(input, field.value, selectionEnd)
    );
  }, 0);
}
