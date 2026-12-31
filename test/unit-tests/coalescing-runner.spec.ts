//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import { createCoalescingRunner } from '../../src/main/utils/coalescing-runner';

describe('createCoalescingRunner', () => {
  it('should combine calls which arrive while the task is running', async () => {
    let runs = 0;
    const run = createCoalescingRunner(async () => {
      runs++;
    });

    await Promise.all([run(), run(), run()]);
    expect(runs).to.equal(2);

    await run();
    expect(runs).to.equal(3);
  });
});
