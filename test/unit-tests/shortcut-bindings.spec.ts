//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import { computeBindings } from '../../src/main/utils/shortcut-bindings';
import { MenuConditions } from '../../src/main/utils/menu-conditions';

const gimp = { appName: 'gimp', windowName: '' };
const firefox = { appName: 'firefox', windowName: '' };
const area = { xMax: 10 };
const areaKey = JSON.stringify(area);

/** Computes the bindings for menus which all use the trigger 'A'. */
function compute(
  conditions: Array<MenuConditions | undefined>,
  input: Partial<Parameters<typeof computeBindings>[0]> = {}
) {
  return computeBindings({
    menus: conditions.map((c) => ({ trigger: 'A', conditions: c })),
    alwaysBound: [],
    context: null,
    titlesAvailable: true,
    areaStates: new Map(),
    ...input,
  });
}

describe('computeBindings', () => {
  it('should bind a shortcut only if the app condition can match', () => {
    const menus = [{ appName: 'gimp' }];
    expect(compute(menus, { context: gimp }).boundTriggers).to.deep.equal(['A']);
    expect(compute(menus, { context: firefox }).boundTriggers).to.deep.equal([]);
    expect(compute(menus).boundTriggers).to.deep.equal(['A']);
  });

  it('should not watch anything if a menu has no conditions', () => {
    const plan = compute([{ appName: 'gimp' }, undefined], { context: firefox });
    expect(plan.boundTriggers).to.deep.equal(['A']);
    expect(plan.needsWindow).to.be.false;
  });

  it('should only need titles if the app condition matches', () => {
    const menus = [{ appName: 'gimp', windowName: 'x' }];
    expect(compute(menus, { context: firefox }).needsTitles).to.be.false;

    const plan = compute(menus, { context: gimp });
    expect(plan.boundTriggers).to.deep.equal([]);
    expect(plan.needsTitles).to.be.true;
  });

  it('should ignore title conditions if titles are not available', () => {
    const plan = compute([{ appName: 'gimp', windowName: 'x' }], {
      context: gimp,
      titlesAvailable: false,
    });
    expect(plan.boundTriggers).to.deep.equal(['A']);
  });

  it('should match invalid regexes as plain text', () => {
    const menus = [{ appName: '/(/' }];
    const matching = { appName: 'a/(/b', windowName: '' };

    expect(compute(menus, { context: matching }).boundTriggers).to.deep.equal(['A']);
    expect(compute(menus, { context: firefox }).boundTriggers).to.deep.equal([]);
  });

  it('should bind area menus unless the pointer is known to be outside', () => {
    const menus = [{ screenArea: area }];

    const unknown = compute(menus);
    expect(unknown.boundTriggers).to.deep.equal(['A']);
    expect([...unknown.areas.keys()]).to.deep.equal([areaKey]);

    const outside = compute(menus, { areaStates: new Map([[areaKey, false]]) });
    expect(outside.boundTriggers).to.deep.equal([]);
    expect([...outside.areas.keys()]).to.deep.equal([areaKey]);
  });

  it('should not watch areas if another menu keeps the trigger bound', () => {
    expect(compute([{ screenArea: area }, undefined]).areas.size).to.equal(0);
  });

  it('should always bind the given triggers and ignore empty ones', () => {
    const plan = computeBindings({
      menus: [{ trigger: '' }, { trigger: 'B', conditions: { appName: 'gimp' } }],
      alwaysBound: ['T'],
      context: firefox,
      titlesAvailable: true,
      areaStates: new Map(),
    });
    expect(plan.boundTriggers).to.deep.equal(['T']);
  });
});
