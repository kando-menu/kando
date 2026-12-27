//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Jvc0n <https://github.com/Jvc0n>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import { WMInfo } from '../../src/common';
import { getMenuGeometry } from '../../src/main/utils/menu-geometry';

const info: WMInfo = {
  windowName: '',
  appName: '',
  pointerX: 2920,
  pointerY: 540,
  workArea: { x: 1920, y: 40, width: 1920, height: 1040 },
};

describe('getMenuGeometry', () => {
  it('should only apply the zoom factor without text scaling', () => {
    const geometry = getMenuGeometry(info, 2);
    expect(geometry.windowBounds).to.deep.equal(info.workArea);
    expect(geometry.mousePosition).to.deep.equal({ x: 500, y: 250 });
    expect(geometry.windowSize).to.deep.equal({ x: 960, y: 520 });
  });

  it('should compensate for the text scaling factor', () => {
    const geometry = getMenuGeometry({ ...info, textScale: 1.25 }, 1);
    expect(geometry.windowBounds).to.deep.equal({
      x: 1920,
      y: 40,
      width: 1536,
      height: 832,
    });
    expect(geometry.mousePosition).to.deep.equal({ x: 800, y: 400 });
    expect(geometry.windowSize).to.deep.equal({ x: 1536, y: 832 });
  });
});
