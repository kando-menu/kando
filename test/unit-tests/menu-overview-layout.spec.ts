//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: TheNinoDev <schoneniklas79@gmail.com>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import {
  computeOverviewLayout,
  OverviewItem,
} from '../../src/settings-renderer/components/menu-preview/overview-layout';
import { ChildMenuItem, RootMenuItem } from '../../src/common';

/**
 * Creates a root menu item with the given children.
 *
 * @param children The children of the root item.
 * @returns The root menu item.
 */
function createRoot(children: ChildMenuItem[]): RootMenuItem {
  return { type: 'root', name: 'Menu', icon: 'menu', iconTheme: 'kando', children };
}

/**
 * Creates a button menu item with the given name.
 *
 * @param name The name of the item.
 * @returns The button menu item.
 */
function createButton(name: string): ChildMenuItem {
  return { type: 'button', name, icon: 'button', iconTheme: 'kando' };
}

/**
 * Creates a submenu menu item with the given name and children.
 *
 * @param name The name of the item.
 * @param children The children of the submenu.
 * @returns The submenu menu item.
 */
function createSubmenu(name: string, children: ChildMenuItem[]): ChildMenuItem {
  return { type: 'submenu', name, icon: 'submenu', iconTheme: 'kando', children };
}

/**
 * Returns all items of the given layout which are at the given depth.
 *
 * @param layout The layout to filter.
 * @param depth The depth to filter for.
 * @returns The items at the given depth.
 */
function itemsAtDepth(layout: OverviewItem[], depth: number): OverviewItem[] {
  return layout.filter((item) => item.depth === depth);
}

/**
 * Returns the item with the given path from the given layout.
 *
 * @param layout The layout to search.
 * @param path The path of the item.
 * @returns The item with the given path.
 */
function itemAtPath(layout: OverviewItem[], path: number[]): OverviewItem {
  const item = layout.find((candidate) => candidate.path.join('.') === path.join('.'));
  if (!item) {
    throw new Error(`No item with path ${path.join('.')}`);
  }

  return item;
}

describe('computeOverviewLayout', () => {
  it('should contain the root item as the only item of an empty menu', () => {
    const layout = computeOverviewLayout(createRoot([]));

    expect(layout).to.have.length(1);
    expect(layout[0]).to.include({
      name: 'Menu',
      type: 'root',
      depth: 0,
      startAngle: 0,
      endAngle: 360,
      innerRadius: 0,
    });
  });

  it('should allocate equal sectors to the children of a flat menu', () => {
    const layout = computeOverviewLayout(
      createRoot([createButton('One'), createButton('Two'), createButton('Three')])
    );

    const children = itemsAtDepth(layout, 1);
    expect(children).to.have.length(3);

    children.forEach((child, index) => {
      expect(child.name).to.equal(['One', 'Two', 'Three'][index]);
      expect(child.endAngle - child.startAngle).to.be.closeTo(120, 1e-9);
      expect(child.startAngle).to.be.closeTo(index * 120, 1e-9);
      expect(child.endAngle).to.be.closeTo((index + 1) * 120, 1e-9);
    });
  });

  it('should allocate sectors proportional to the number of leaves', () => {
    const layout = computeOverviewLayout(
      createRoot([
        createButton('One'),
        createSubmenu('Nested', [createButton('A'), createButton('B')]),
        createButton('Three'),
      ])
    );

    expect(
      itemAtPath(layout, [0]).endAngle - itemAtPath(layout, [0]).startAngle
    ).to.be.closeTo(90, 1e-9);
    expect(
      itemAtPath(layout, [1]).endAngle - itemAtPath(layout, [1]).startAngle
    ).to.be.closeTo(180, 1e-9);
    expect(
      itemAtPath(layout, [2]).endAngle - itemAtPath(layout, [2]).startAngle
    ).to.be.closeTo(90, 1e-9);
  });

  it('should treat submenus without children as leaves', () => {
    const layout = computeOverviewLayout(
      createRoot([createSubmenu('Empty', []), createButton('One')])
    );

    expect(layout).to.have.length(3);
    expect(
      itemAtPath(layout, [0]).endAngle - itemAtPath(layout, [0]).startAngle
    ).to.be.closeTo(180, 1e-9);
    expect(
      itemAtPath(layout, [1]).endAngle - itemAtPath(layout, [1]).startAngle
    ).to.be.closeTo(180, 1e-9);
  });

  it('should nest the children of a submenu into its sector', () => {
    const layout = computeOverviewLayout(
      createRoot([
        createButton('One'),
        createSubmenu('Nested', [createButton('A'), createButton('B')]),
      ])
    );

    const parent = itemAtPath(layout, [1]);
    const children = [itemAtPath(layout, [1, 0]), itemAtPath(layout, [1, 1])];

    children.forEach((child) => {
      expect(child.depth).to.equal(2);
      expect(child.startAngle).to.be.at.least(parent.startAngle);
      expect(child.endAngle).to.be.at.most(parent.endAngle);
      expect(child.innerRadius).to.be.above(parent.outerRadius);
    });

    expect(children[0].startAngle).to.be.closeTo(parent.startAngle, 1e-9);
    expect(children[1].endAngle).to.be.closeTo(parent.endAngle, 1e-9);
    expect(children[0].endAngle).to.be.closeTo(children[1].startAngle, 1e-9);
  });

  it('should create one separated ring per nesting level', () => {
    const layout = computeOverviewLayout(
      createRoot([
        createSubmenu('Nested', [
          createSubmenu('Deeper', [createButton('A'), createButton('B')]),
        ]),
      ])
    );

    const rings = [0, 1, 2, 3].map((depth) => itemsAtDepth(layout, depth));
    expect(rings[0]).to.have.length(1);
    expect(rings[1]).to.have.length(1);
    expect(rings[2]).to.have.length(1);
    expect(rings[3]).to.have.length(2);

    for (let depth = 1; depth < rings.length; depth++) {
      expect(rings[depth][0].innerRadius).to.be.above(rings[depth - 1][0].outerRadius);
      expect(rings[depth][0].outerRadius).to.be.at.most(1);
    }
  });

  it('should tile the full circle with the children of the root item', () => {
    const layout = computeOverviewLayout(
      createRoot([
        createButton('One'),
        createSubmenu('Nested', [
          createButton('A'),
          createSubmenu('Deeper', [createButton('B'), createButton('C')]),
        ]),
        createSubmenu('Empty', []),
      ])
    );

    const ring = itemsAtDepth(layout, 1)
      .slice()
      .sort((a, b) => a.startAngle - b.startAngle);

    expect(ring[0].startAngle).to.be.closeTo(0, 1e-9);
    ring.forEach((item, index) => {
      if (index > 0) {
        expect(item.startAngle).to.be.closeTo(ring[index - 1].endAngle, 1e-9);
      }
    });
    expect(ring[ring.length - 1].endAngle).to.be.closeTo(360, 1e-9);
  });

  it('should tile the sector of each submenu with its children', () => {
    const layout = computeOverviewLayout(
      createRoot([
        createButton('One'),
        createSubmenu('Nested', [
          createButton('A'),
          createSubmenu('Deeper', [createButton('B'), createButton('C')]),
          createButton('D'),
        ]),
        createButton('Three'),
      ])
    );

    layout.forEach((parent) => {
      const children = layout
        .filter(
          (item) =>
            item.depth === parent.depth + 1 &&
            item.path.length === parent.path.length + 1 &&
            parent.path.every((index, index_) => item.path[index_] === index)
        )
        .sort((a, b) => a.startAngle - b.startAngle);

      if (children.length === 0) {
        return;
      }

      expect(children[0].startAngle).to.be.closeTo(parent.startAngle, 1e-9);
      children.forEach((child, index) => {
        if (index > 0) {
          expect(child.startAngle).to.be.closeTo(children[index - 1].endAngle, 1e-9);
        }
      });
      expect(children[children.length - 1].endAngle).to.be.closeTo(parent.endAngle, 1e-9);
    });
  });

  it('should keep all items in the normalized bounds', () => {
    const layout = computeOverviewLayout(
      createRoot([
        createButton('One'),
        createSubmenu('Nested', [createButton('A'), createButton('B')]),
      ])
    );

    layout.forEach((item) => {
      expect(item.innerRadius).to.be.at.least(0);
      expect(item.outerRadius).to.be.at.most(1);
      expect(item.innerRadius).to.be.below(item.outerRadius);
      expect(item.startAngle).to.be.below(item.endAngle);
      expect(item.endAngle).to.be.at.most(360);
    });
  });

  it('should preserve the order of the menu items', () => {
    const layout = computeOverviewLayout(
      createRoot([
        createButton('One'),
        createSubmenu('Nested', [createButton('A'), createButton('B')]),
        createButton('Three'),
      ])
    );

    expect(layout.map((item) => item.name)).to.deep.equal([
      'Menu',
      'One',
      'Nested',
      'A',
      'B',
      'Three',
    ]);
  });
});
