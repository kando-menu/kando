//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: TheNinoDev <schoneniklas79@gmail.com>
// SPDX-License-Identifier: MIT

import { ChildMenuItem, MenuItemType, RootMenuItem } from '../../../common';

/** The radius of the central circle which represents the root menu item. */
const ROOT_RADIUS = 0.16;

/** The fraction of a ring's width which is kept free on its inner and outer side. */
const RING_INSET = 0.06;

/**
 * This is a single item in the whole-menu overview. All positions are given in a
 * normalized space: The center of the layout is (0.5, 0.5) of the preview area, radii are
 * between 0.0 and 1.0 and angles are in degrees with 0° pointing upwards. Angles increase
 * clockwise, just like in the actual menu.
 */
export type OverviewItem = {
  /** The path of indices leading to this item from the root item. Empty for the root. */
  path: number[];

  /** The name of the menu item. */
  name: string;

  /** The type of the menu item. */
  type: MenuItemType;

  /** The icon of the menu item. */
  icon: string;

  /** The theme from which the above icon should be used. */
  iconTheme: string;

  /** The nesting depth of the item. The root has depth 0, its children have depth 1. */
  depth: number;

  /** The angle at which the sector of this item starts. */
  startAngle: number;

  /** The angle at which the sector of this item ends. */
  endAngle: number;

  /** The inner radius of the sector of this item. */
  innerRadius: number;

  /** The outer radius of the sector of this item. */
  outerRadius: number;
};

/**
 * This counts the number of leaf items below the given item. Each leaf item is allocated
 * the same amount of angular space in the overview, hence items with more leaves get a
 * larger sector. A submenu without children is considered a leaf.
 *
 * @param item The item to count the leaves of.
 * @returns The number of leaves below the given item, at least 1.
 */
function countLeaves(item: RootMenuItem | ChildMenuItem): number {
  if (item.type === 'button' || item.children.length === 0) {
    return 1;
  }

  return item.children.reduce((count, child) => count + countLeaves(child), 0);
}

/**
 * This returns the maximum nesting depth of the given item. The root item has depth 0,
 * its children have depth 1 and so on.
 *
 * @param item The item to compute the depth of.
 * @param depth The depth of the given item. Defaults to 0.
 * @returns The maximum depth of the subtree of the given item.
 */
function getMaxDepth(item: RootMenuItem | ChildMenuItem, depth = 0): number {
  if (item.type === 'button' || item.children.length === 0) {
    return depth;
  }

  return Math.max(...item.children.map((child) => getMaxDepth(child, depth + 1)));
}

/**
 * This computes a space-filling layout for the entire menu tree. Each nesting level is
 * rendered in its own ring around the root item. The angular space of a submenu is shared
 * by its children, proportional to the number of leaves below each child. As every item
 * gets its own sector, no two items can overlap regardless of the structure of the menu.
 *
 * Note that this layout deliberately does not preserve the exact angles of the actual
 * menu. It rather preserves the hierarchy and the order of the items. This is required to
 * be able to show all submenus at once.
 *
 * @param root The root item of the menu.
 * @returns A flat list of all items of the menu with their positions in the overview.
 */
export function computeOverviewLayout(root: RootMenuItem): OverviewItem[] {
  const items: OverviewItem[] = [];
  const maxDepth = Math.max(1, getMaxDepth(root));
  const ringWidth = (1 - ROOT_RADIUS) / maxDepth;

  items.push({
    path: [],
    name: root.name,
    type: root.type,
    icon: root.icon,
    iconTheme: root.iconTheme,
    depth: 0,
    startAngle: 0,
    endAngle: 360,
    innerRadius: 0,
    outerRadius: ROOT_RADIUS,
  });

  const placeChildren = (
    children: ChildMenuItem[],
    depth: number,
    path: number[],
    startAngle: number,
    angularSpace: number
  ) => {
    const leafCount = children.reduce((count, child) => count + countLeaves(child), 0);
    let angle = startAngle;

    children.forEach((child, index) => {
      const childAngularSpace = (angularSpace * countLeaves(child)) / leafCount;
      const childPath = [...path, index];

      items.push({
        path: childPath,
        name: child.name,
        type: child.type,
        icon: child.icon,
        iconTheme: child.iconTheme,
        depth,
        startAngle: angle,
        endAngle: angle + childAngularSpace,
        innerRadius: ROOT_RADIUS + (depth - 1) * ringWidth + RING_INSET * ringWidth,
        outerRadius: ROOT_RADIUS + depth * ringWidth - RING_INSET * ringWidth,
      });

      if (child.type === 'submenu' && child.children.length > 0) {
        placeChildren(child.children, depth + 1, childPath, angle, childAngularSpace);
      }

      angle += childAngularSpace;
    });
  };

  if (root.children.length > 0) {
    placeChildren(root.children, 1, [], 0, 360);
  }

  return items;
}
