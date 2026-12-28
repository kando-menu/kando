// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { expect, test, TEST_FILE_ICON_THEME } from './fixtures';
import { editorSeed, readMenus } from './editor-helpers';

test.use({ seed: editorSeed });

test('preview edits menu items and workflows and persists them after restart', async ({
  kando,
}) => {
  const page = kando.settingsWindow;
  const previewChildren = page.locator('[class*="previewArea"] [class*="child-"]');
  await expect(previewChildren).toHaveCount(2);

  await previewChildren.nth(0).focus();
  await page.keyboard.press('Enter');
  const itemName = page.locator('input[class*="invisible"]');
  await expect(itemName).toHaveValue('First Item');
  await itemName.fill('Edited Item');
  await itemName.press('Enter');
  await expect
    .poll(async () => (await readMenus(kando))[0].root.children[0].name)
    .toBe('Edited Item');

  const selectedItemTools = page.locator('[data-tooltip-content="Duplicate menu item"]');
  await selectedItemTools.click();
  await expect.poll(async () => (await readMenus(kando))[0].root.children.length).toBe(3);

  await page.locator('[data-tooltip-content="Delete menu item"]').click();
  await expect.poll(async () => (await readMenus(kando))[0].root.children.length).toBe(2);

  await previewChildren.nth(0).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Add Action' }).click();
  const actionPicker = page.getByPlaceholder('Search for an action…');
  await expect(actionPicker).toBeVisible();
  await actionPicker.fill('Delay');
  await page.getByRole('button', { name: /Delay/ }).click();
  const delayCard = page.locator('[class*="actionItem"]').filter({ hasText: 'Delay' });
  await delayCard.locator('input[type="number"]').fill('0.5');
  await delayCard.locator('input[type="number"]').press('Enter');
  await expect
    .poll(async () => {
      const item = (await readMenus(kando))[0].root.children[0];
      return item.type === 'button' ? item.selectWorkflow?.actions[0] : undefined;
    })
    .toMatchObject({ type: 'delay', duration: 0.5 });

  await kando.restart();
  const savedMenus = await readMenus(kando);
  expect(savedMenus[0].root.children.map((child) => child.name)).toEqual([
    'Edited Item',
    'Nested Menu',
  ]);
  expect(savedMenus[0].root.children[0]).toMatchObject({
    selectWorkflow: { actions: [{ type: 'delay', duration: 0.5 }] },
  });
  expect(kando.errors).toEqual([]);
});

test('picks icons of different themes from the list of all icons', async ({ kando }) => {
  const page = kando.settingsWindow;
  const readIcon = async () => {
    const { icon, iconTheme } = (await readMenus(kando))[0].root.children[0];
    return { icon, iconTheme };
  };

  await page.locator('[class*="previewArea"] [class*="child-"]').first().focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'star', exact: true }).click();

  const search = page.getByPlaceholder('Search icons…');
  const themes = page.getByRole('combobox').filter({ hasText: 'All Icons' });
  await themes.selectOption({ label: 'All Icons' });

  await search.fill('discord');
  await page.locator('[data-tooltip-content="Simple Icons: Discord"]').click();
  await expect.poll(readIcon).toEqual({ icon: 'discord', iconTheme: 'simple-icons' });

  // The picker keeps showing all themes, so the next icon can come from another one.
  await expect(themes.locator('option:checked')).toHaveText('All Icons');
  await search.fill('test-icon');
  await page
    .locator(`[data-tooltip-content="${TEST_FILE_ICON_THEME}: test-icon.svg"]`)
    .click();
  await expect
    .poll(readIcon)
    .toEqual({ icon: 'test-icon.svg', iconTheme: TEST_FILE_ICON_THEME });
  expect(kando.errors).toEqual([]);
});
