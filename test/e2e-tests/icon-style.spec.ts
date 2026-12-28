// SPDX-FileCopyrightText: Kando contributors
// SPDX-License-Identifier: MIT

import { expect, test } from './fixtures';
import { editorSeed, readMenus } from './editor-helpers';

test.use({ seed: editorSeed });

test('adjusts a Material icon in the picker and renders the saved style after restart', async ({
  kando,
}) => {
  const page = kando.settingsWindow;
  const first = page.locator('[class*="previewArea"] [class*="child-"]').first();
  await first.press('Enter');
  await page.getByRole('button', { name: 'Choose icon' }).click();
  const size = page.getByRole('slider', { name: 'Size' });
  await size.hover();
  const slider = await size.boundingBox();
  await page.mouse.move(slider.x + slider.width / 2, slider.y + slider.height / 2);
  await page.mouse.down();
  await page.mouse.move(slider.x, slider.y + slider.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(size).toHaveValue('50');
  await expect(first.locator('i')).toHaveCSS('scale', '0.5');
  const preview = page.locator('[data-tooltip-content="Drag to position the icon"]');
  const box = await preview.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 10, box.y + box.height / 2 + 10, {
    steps: 5,
  });
  await page.mouse.up();
  await page.getByRole('slider', { name: 'Horizontal offset' }).press('ArrowRight');
  await page.getByRole('slider', { name: 'Vertical offset' }).press('ArrowRight');
  const dialog = page.getByRole('dialog', { name: 'Choose icon' });
  await dialog.getByRole('button', { name: '#ffb55e' }).click();
  await expect(first.locator('i')).toHaveCSS('color', 'rgb(255, 181, 94)');
  await dialog.getByRole('button', { name: 'Custom color' }).click();
  const color = page.getByRole('textbox', { name: 'Custom color' });
  const initial = await color.inputValue();
  await page.locator('.react-colorful__saturation').click();
  await expect(color).not.toHaveValue(initial);
  await color.fill('#ff3366');
  await page.keyboard.press('Escape');
  await expect(color).toBeHidden();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(first.locator('i')).toHaveCSS('color', 'rgb(255, 51, 102)');
  await expect
    .poll(async () => (await readMenus(kando))[0].root.children[0].iconStyle)
    .toEqual({
      scale: 50,
      offsetX: -9,
      offsetY: 11,
      color: '#ff3366',
    });

  await kando.restart();
  await kando.openMenu('Work Menu');
  const icon = kando.menuWindow.locator('[data-name="First Item"] .icon-container i');
  await expect(icon).toHaveCSS('color', 'rgb(255, 51, 102)');
  await expect(icon).toHaveCSS('scale', '0.5');
  await expect(icon).toHaveCSS('translate', /^-[\d.]+px [\d.]+px$/);
  expect(kando.errors).toEqual([]);
});

test.describe('legacy Simple Icons', () => {
  const root = {
    ...editorSeed.menus[0].root,
    icon: 'github',
    iconTheme: 'simple-icons-colored',
  };
  test.use({ seed: { ...editorSeed, menus: [{ root }] } });
  test('offers one theme with brand colors and a reset to the theme color', async ({
    kando,
  }) => {
    const page = kando.settingsWindow;
    const choose = page.getByRole('button', { name: 'Choose icon' });
    await expect(choose.locator('.si-github.si--color')).toHaveCount(1);
    await choose.click();
    await expect(page.locator('option[value^="simple-icons"]')).toHaveCount(1);
    const brand = page.getByRole('button', { name: 'Brand color' });
    await expect(brand).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Reset icon adjustments' }).click();
    await expect(brand).toHaveAttribute('aria-pressed', 'false');
    await expect(choose.locator('.si--color')).toHaveCount(0);
    await brand.click();
    await page.getByPlaceholder('Search icons…').fill('gitlab');
    await page.locator('button:has(.si-gitlab.si--color)').click();
    await page.keyboard.press('Escape');
    await expect
      .poll(async () => (await readMenus(kando))[0].root)
      .toMatchObject({
        icon: 'gitlab',
        iconTheme: 'simple-icons',
        iconStyle: { color: 'brand' },
      });
    expect(kando.errors).toEqual([]);
  });
});
