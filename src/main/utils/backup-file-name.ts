//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Viet Nguyen <https://github.com/tiepviet>
// SPDX-License-Identifier: MIT

/**
 * Creates a default file name for a backup. It contains the local date and time in a
 * sortable format without any characters which are not allowed in file names on Windows.
 *
 * @param name The first part of the file name.
 * @param date The time of the backup.
 * @returns A file name like 'menu-settings-backup-2026-01-31_09-05.json'.
 */
export function getBackupFileName(name: string, date = new Date()): string {
  // Date can only be formatted as ISO string in UTC, so we shift it by the local offset.
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  const timestamp = localDate.toISOString().slice(0, 16).replace('T', '_');
  return `${name}-${timestamp.replace(':', '-')}.json`;
}
