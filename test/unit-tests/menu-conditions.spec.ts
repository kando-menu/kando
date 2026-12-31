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
  AREA_ENTER_MARGIN,
  getConditionScore,
  isInScreenArea,
} from '../../src/main/utils/menu-conditions';

const info = {
  appName: 'Gimp',
  windowName: 'image.png - GIMP',
  pointerX: 100,
  pointerY: 100,
};

describe('Menu conditions', () => {
  it('should count the fulfilled conditions', () => {
    expect(getConditionScore({ appName: 'gimp', windowName: 'image' }, info)).to.equal(2);
    expect(getConditionScore({ appName: 'gimp', windowName: 'text' }, info)).to.be.null;
    expect(getConditionScore(undefined, info)).to.equal(0);
  });

  it('should ignore empty conditions', () => {
    const conditions = { appName: '', windowName: '', screenArea: {} };
    expect(getConditionScore(conditions, info)).to.equal(0);
  });

  it('should check the screen area', () => {
    expect(getConditionScore({ screenArea: { xMin: 100, yMax: 100 } }, info)).to.equal(1);
    expect(getConditionScore({ screenArea: { xMin: 101 } }, info)).to.be.null;
  });

  it('should enlarge screen areas by the margin', () => {
    expect(isInScreenArea({ xMax: 10 }, 18, 0, AREA_ENTER_MARGIN)).to.be.true;
    expect(isInScreenArea({ xMax: 10 }, 19, 0, AREA_ENTER_MARGIN)).to.be.false;
  });
});
