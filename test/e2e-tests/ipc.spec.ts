// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import fs from 'fs/promises';
import path from 'path';

import { IPCObserverClient } from '../../src/common/ipc/ipc-observer-client';
import { IPCShowCustomMenuClient } from '../../src/common/ipc/ipc-show-custom-menu-client';
import { IPC_INFO_SCHEMA, IPCErrorReason } from '../../src/common/ipc/types';
import { RootMenuItem } from '../../src/common/settings-schemata';
import { expect, test } from './fixtures';
import { simpleSeed } from './simple-menus';

test.use({ seed: simpleSeed });

test('the IPC observer and custom-menu client communicate with the real app', async ({
  kando,
}) => {
  const infoPath = path.join(await kando.getUserDataDirectory(), 'ipc-info.json');
  const ipcInfo = IPC_INFO_SCHEMA.parse(JSON.parse(await fs.readFile(infoPath, 'utf8')));

  const observer = new IPCObserverClient(
    ipcInfo.port,
    ipcInfo.apiVersion,
    ipcInfo.secret
  );
  const customMenuClient = new IPCShowCustomMenuClient(
    ipcInfo.port,
    ipcInfo.apiVersion,
    ipcInfo.secret
  );

  // A client without valid credentials must be declined by the real app.
  const intruder = new IPCShowCustomMenuClient(
    ipcInfo.port,
    ipcInfo.apiVersion,
    'A'.repeat(ipcInfo.secret.length)
  );
  await expect(intruder.init()).rejects.toBe(IPCErrorReason.eAuthenticationFailed);
  const interactions: Array<{ interaction: string; path: number[] }> = [];
  observer.on('interaction', (interaction, itemPath) => {
    interactions.push({ interaction, path: itemPath });
  });

  try {
    await Promise.all([observer.init(), customMenuClient.init()]);
    observer.startObserving();
    await kando.menuWindow.waitForTimeout(100);

    const customMenu: RootMenuItem = {
      type: 'root',
      name: 'IPC Custom Menu',
      icon: 'home',
      iconTheme: 'material-symbols-rounded',
      children: [
        {
          type: 'button',
          name: 'IPC Item',
          icon: 'check',
          iconTheme: 'material-symbols-rounded',
          selectWorkflow: { actions: [] },
        },
      ],
    };
    customMenuClient.showMenu(customMenu);
    await expect(kando.menuWindow.locator('.menu-node.type-root')).toHaveAttribute(
      'data-name',
      'IPC Custom Menu'
    );
    await kando.menuWindow.keyboard.press('Escape');

    await expect
      .poll(() => interactions.some(({ interaction }) => interaction === 'closeMenu'))
      .toBe(true);
    await kando.waitForMenuHidden();
    expect(kando.errors).toEqual([]);
  } finally {
    observer.close();
    customMenuClient.close();
  }
});
