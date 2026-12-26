//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Viet Nguyen <https://github.com/tiepviet>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import { getBackupFileName } from '../../src/main/utils/backup-file-name';

describe('getBackupFileName', () => {
  it('appends the zero-padded local date and time without colons', () => {
    expect(getBackupFileName('backup', new Date(2026, 0, 2, 3, 4))).to.equal(
      'backup-2026-01-02_03-04.json'
    );
    expect(getBackupFileName('backup', new Date(2026, 6, 31, 23, 59))).to.equal(
      'backup-2026-07-31_23-59.json'
    );
  });
});
