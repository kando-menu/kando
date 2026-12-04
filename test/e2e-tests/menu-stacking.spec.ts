// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { MenuV2 } from '../../src/common/settings-schemata';
import { expect, test } from './fixtures';

// Regression tests for the stacking order of menu branches on the current selection
// path (#758). The menu is three levels deep so that the stacking behavior can be
// verified at every level of the nested path.
const stackingMenu: MenuV2 = {
  root: {
    type: 'root',
    name: 'Stacking Menu',
    icon: 'home',
    iconTheme: 'material-symbols-rounded',
    children: [
      {
        type: 'submenu',
        name: 'Outer Submenu',
        icon: 'folder',
        iconTheme: 'material-symbols-rounded',
        angle: 0,
        children: [
          {
            type: 'submenu',
            name: 'Inner Submenu',
            icon: 'folder',
            iconTheme: 'material-symbols-rounded',
            angle: 0,
            children: [
              {
                type: 'button',
                name: 'Leaf',
                icon: 'check',
                iconTheme: 'material-symbols-rounded',
                selectWorkflow: { actions: [] },
              },
            ],
          },
          {
            type: 'button',
            name: 'Outer Sibling',
            icon: 'check',
            iconTheme: 'material-symbols-rounded',
            angle: 180,
            selectWorkflow: { actions: [] },
          },
        ],
      },
      {
        type: 'button',
        name: 'Root Sibling',
        icon: 'check',
        iconTheme: 'material-symbols-rounded',
        angle: 180,
        selectWorkflow: { actions: [] },
      },
    ],
  },
};

test.use({
  seed: {
    menus: [stackingMenu],
    config: {
      showIntroductionDialog: false,
      enableMenuAnimations: false,
    },
  },
});

/** Reads one computed style property from all elements matching the locator. */
async function computedStyles(
  locator: import('@playwright/test').Locator,
  property: string
) {
  return locator.evaluateAll(
    (nodes, prop) =>
      nodes.map((node) => window.getComputedStyle(node).getPropertyValue(prop)),
    property
  );
}

test('nodes on the selection path are stacked above their older siblings', async ({
  kando,
}) => {
  const menu = kando.menuWindow.locator('#kando-menu');
  await kando.openMenu('Stacking Menu');
  await kando.selectItem([0]);
  await kando.selectItem([0, 0]);

  // The path is root > outer submenu > inner submenu (active).
  await expect(menu.locator('.menu-node.parent')).toHaveCount(2);
  await expect(menu.locator('.menu-node.active')).toHaveCount(1);

  // Every node of the path below the root needs its own elevated z-index, as each
  // transformed node creates its own stacking context.
  await expect
    .poll(() =>
      computedStyles(menu.locator('.menu-node.parent > .menu-node.parent'), 'z-index')
    )
    .toEqual(['100']);
  await expect
    .poll(() =>
      computedStyles(menu.locator('.menu-node.parent > .menu-node.active'), 'z-index')
    )
    .toEqual(['100']);

  // Siblings which are not part of the path must not be elevated.
  const siblingZIndices = await computedStyles(
    menu.locator('.menu-node.parent > .menu-node.grandchild'),
    'z-index'
  );
  expect(siblingZIndices).toHaveLength(2);
  expect(siblingZIndices).not.toContain('100');
  expect(kando.errors).toEqual([]);
});
