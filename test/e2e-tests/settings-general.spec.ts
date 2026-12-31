// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import fs from 'fs';
import path from 'path';
import { expect, KandoApp, test } from './fixtures';

test('general settings dialog can be opened and closed with the mouse', async ({
  kando,
}) => {
  const page = kando.settingsWindow;

  const welcomeTitle = page.getByText('Welcome to Kando!');
  await expect(welcomeTitle).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(welcomeTitle).toBeHidden();

  // The toolbar buttons have no text, so we find them by their tooltip.
  await page.locator('button[data-tooltip-content="General Settings"]').click();

  const dialogTitle = page.getByText('General Settings', { exact: true });
  await expect(dialogTitle).toBeVisible();

  await page.getByRole('button', { name: 'Close' }).click();
  await expect(dialogTitle).toBeHidden();

  expect(kando.errors).toEqual([]);
});

test('menu behavior tab offers configurable right and middle mouse buttons', async ({
  kando,
}) => {
  const page = kando.settingsWindow;
  await page.getByRole('button', { name: 'Close' }).click();
  await page.locator('button[data-tooltip-content="General Settings"]').click();
  await page
    .locator('div[class^="category"]')
    .filter({ hasText: 'Menu Behavior' })
    .click();

  // Each dropdown sits in a row with a label span. The innermost row div containing the
  // label span and exactly one select ties every select to its label text.
  const selectOf = (label: string) =>
    page
      .locator('div')
      .filter({ has: page.locator('span', { hasText: new RegExp(`^${label}$`) }) })
      .filter({ has: page.locator('select') })
      .last()
      .locator('select');
  const rightSelect = selectOf('Right mouse button');
  const middleSelect = selectOf('Middle mouse button');
  await expect(rightSelect).toHaveCount(1);
  await expect(middleSelect).toHaveCount(1);
  await expect(page.getByText('Right mouse button selects parent')).toHaveCount(0);

  // Check the defaults, then change both and check that the config file follows.
  await expect(rightSelect).toHaveValue('close');
  await expect(middleSelect).toHaveValue('select');

  // Each dropdown offers the same four options.
  const expectedOptions = [
    'Select item',
    'Do nothing',
    'Close menu',
    'Navigate up one level',
  ];
  for (const select of [rightSelect, middleSelect]) {
    await expect(select.locator('option')).toHaveText(expectedOptions);
  }

  await rightSelect.selectOption('select-parent');
  await middleSelect.selectOption('close');

  await expect
    .poll(async () => {
      const config = (await kando.readSettingsFile('config')) as {
        rightMouseButtonBehavior: string;
        middleMouseButtonBehavior: string;
      };
      return [config.rightMouseButtonBehavior, config.middleMouseButtonBehavior];
    })
    .toEqual(['select-parent', 'close']);

  // Also exercise the 'select' value, choosing one that differs from the current one.
  await rightSelect.selectOption({ label: 'Select item' });
  await expect
    .poll(async () => {
      const config = (await kando.readSettingsFile('config')) as {
        rightMouseButtonBehavior: string;
      };
      return config.rightMouseButtonBehavior;
    })
    .toBe('select');
  expect(kando.errors).toEqual([]);
});

test('settings window can use the native title bar after a restart', async ({
  kando,
}) => {
  // Kando's own title bar draws its window buttons as a window-controls overlay.
  const usesOwnTitlebar = () =>
    kando.settingsWindow.evaluate(
      () =>
        (navigator as Navigator & { windowControlsOverlay: { visible: boolean } })
          .windowControlsOverlay.visible
    );

  await expect.poll(usesOwnTitlebar).toBe(true);

  const page = kando.settingsWindow;
  await page.getByRole('button', { name: 'Close' }).click();
  await page.locator('button[data-tooltip-content="General Settings"]').click();
  await page
    .locator('div[class^="category"]')
    .filter({ hasText: 'Settings Dialog & Tray Icon' })
    .click();
  await page.getByRole('checkbox', { name: 'Use native title bar' }).check();

  await expect
    .poll(async () => {
      const config = (await kando.readSettingsFile('config')) as {
        settingsWindowNativeTitlebar: boolean;
      };
      return config.settingsWindowNativeTitlebar;
    })
    .toBe(true);

  await kando.restart();
  await expect.poll(usesOwnTitlebar).toBe(false);
  expect(kando.errors).toEqual([]);
});

const openBackupPage = async (kando: KandoApp) => {
  const page = kando.settingsWindow;
  // The introduction dialog is shown on every start.
  await page.getByRole('button', { name: 'Close' }).click();
  await page.locator('button[data-tooltip-content="General Settings"]').click();
  await page
    .locator('div[class^="category"]')
    .filter({ hasText: 'Backup & Restore' })
    .click();
};

for (const { file, prefix } of [
  { file: 'menus.json', prefix: 'menu-settings-backup' },
  { file: 'config.json', prefix: 'general-settings-backup' },
]) {
  test(`backups of ${file} have a timestamped name and remember their directory`, async ({
    kando,
  }) => {
    const backupDirectory = path.join(path.dirname(kando.configDirectory), 'backups');
    const backupPath = path.join(backupDirectory, 'backup.json');
    fs.mkdirSync(backupDirectory);

    const expectDefaultPath = async (button: string, directory: string, name: RegExp) => {
      await kando.settingsWindow
        .getByRole('button', { name: `${button} ${file}` })
        .click();
      await expect
        .poll(async () => {
          const defaultPath = (await kando.readFileDialogDefaultPath()) ?? '';
          return (
            path.dirname(defaultPath) === directory &&
            name.test(path.basename(defaultPath))
          );
        })
        .toBe(true);
    };
    const timestampedName = new RegExp(
      `^${prefix}-\\d{4}-\\d{2}-\\d{2}_\\d{2}-\\d{2}\\.json$`
    );

    await openBackupPage(kando);

    await kando.stubFileDialog('save', backupPath);
    await expectDefaultPath('Backup', kando.configDirectory, timestampedName);
    await expect.poll(() => fs.existsSync(backupPath)).toBe(true);

    // The directory is used for all backup and restore dialogs, also after a restart.
    await kando.restart();
    await openBackupPage(kando);
    await kando.stubFileDialog('save', null);
    await expectDefaultPath('Backup', backupDirectory, timestampedName);
    await kando.stubFileDialog('open', null);
    await expectDefaultPath('Restore', path.dirname(backupDirectory), /^backups$/);

    // If the directory is gone, the config directory is used again.
    fs.rmSync(backupDirectory, { recursive: true });
    await kando.stubFileDialog('save', null);
    await expectDefaultPath('Backup', kando.configDirectory, timestampedName);
    expect(kando.errors).toEqual([]);
  });
}
