//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

// SPDX-FileCopyrightText: Alex <alex.castillog33@gmail.com>
// SPDX-License-Identifier: MIT

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect } from 'chai';

import { LinuxBackend } from '../../src/main/backends/linux/backend';

describe('Linux system icon priority', () => {
  let directory: string;
  let backend: LinuxBackend;

  function createIcon(...parts: string[]): string {
    const filename = path.join(directory, ...parts);
    fs.mkdirSync(path.dirname(filename), { recursive: true });
    fs.writeFileSync(filename, '');
    return 'file://' + filename;
  }

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kando-icons-'));
    // Skip desktop discovery and point icon lookup at the test fixtures.
    backend = Object.create(LinuxBackend.prototype);
    backend['getCurrentIconTheme'] = async () => 'test-theme';
    backend['iconThemePaths'] = ['user', 'system'].map((scope) =>
      path.join(directory, scope, 'icons')
    );
    backend['specialIconDirectories'] = ['user', 'system'].map((scope) =>
      path.join(directory, scope, 'pixmaps')
    );
  });

  afterEach(() => {
    fs.rmSync(directory, { recursive: true, force: true });
  });

  it('keeps the user pixmap preferred across reloads', async () => {
    const userIcon = createIcon('user', 'pixmaps', 'test-icon.png');
    createIcon('system', 'pixmaps', 'test-icon.png');

    const first = await backend.getSystemIcons();
    const second = await backend.getSystemIcons();

    expect([first.get('test-icon'), second.get('test-icon')]).to.deep.equal([
      userIcon,
      userIcon,
    ]);
  });

  it('prefers the scalable size in the highest-priority theme directory', async () => {
    const userTheme = ['user', 'icons', 'test-theme'];
    const scalableIcon = createIcon(...userTheme, 'scalable', 'apps', 'test-icon.svg');
    createIcon(...userTheme, '48x48', 'apps', 'test-icon.png');
    createIcon('system', 'icons', 'test-theme', 'scalable', 'apps', 'test-icon.svg');

    const icons = await backend.getSystemIcons();

    expect(icons.get('test-icon')).to.equal(scalableIcon);
  });
});
