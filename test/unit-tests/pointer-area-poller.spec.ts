//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import { Vec2 } from '../../src/common';
import { PointerAreaPoller } from '../../src/main/utils/pointer-area-poller';

/** Waits long enough for at least one more poll. */
const nextPoll = () => new Promise((resolve) => setTimeout(resolve, 150));

describe('PointerAreaPoller', () => {
  let pointer: Vec2 | null;
  let reports: boolean[][];
  let poller: PointerAreaPoller;

  beforeEach(() => {
    pointer = { x: 100, y: 0 };
    reports = [];
    poller = new PointerAreaPoller(async () => {
      if (!pointer) {
        throw new Error('No pointer');
      }
      return pointer;
    });
  });

  afterEach(() => poller.stop());

  it('should report changes with hysteresis', async () => {
    poller.start([{ xMax: 10 }], (inside) => reports.push(inside));
    await nextPoll();
    expect(reports).to.deep.equal([[false]]);

    // Outside of the enter margin.
    pointer = { x: 20, y: 0 };
    await nextPoll();
    expect(reports).to.deep.equal([[false]]);

    pointer = { x: 18, y: 0 };
    await nextPoll();
    expect(reports).to.deep.equal([[false], [true]]);

    // Still inside of the leave margin.
    pointer = { x: 26, y: 0 };
    await nextPoll();
    expect(reports).to.deep.equal([[false], [true]]);

    pointer = { x: 27, y: 0 };
    await nextPoll();
    expect(reports).to.deep.equal([[false], [true], [false]]);
  });

  it('should report all areas as inside if the pointer is unknown', async () => {
    pointer = null;
    poller.start([{ xMax: 10 }, { yMin: 10 }], (inside) => reports.push(inside));
    await nextPoll();

    expect(reports).to.deep.equal([[true, true]]);
  });

  it('should not report anything after being stopped', async () => {
    poller.start([{ xMax: 10 }], (inside) => reports.push(inside));
    poller.stop();
    await nextPoll();

    expect(reports).to.deep.equal([]);
  });
});
