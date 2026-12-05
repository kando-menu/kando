//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Jonathan Hurst <jpch2k4@gmail.com>
// SPDX-License-Identifier: MIT

import mock from 'mock-fs';
import path from 'node:path';
import { expect } from 'chai';
import {
  assignCustomConfigDirectory,
  getConfigDirectory,
  portableJsonFileName,
  resolveConfigDirectory,
  resetConfigDirectoryForTesting,
} from '../../src/main/settings';
import fs from 'node:fs';
import { after, beforeEach } from 'mocha';

describe('config directory creation', () => {
  before(() => {
    mock({
      configDirectoryTests: {},
    });

    const portableModeFilePath = path.dirname(process.execPath);

    if (!fs.existsSync(portableModeFilePath)) {
      fs.mkdirSync(portableModeFilePath, { recursive: true });
    }
  });

  beforeEach(() => {
    resetConfigDirectoryForTesting();
  });

  after(() => {
    mock.restore();
  });

  it('resolves portable and override paths without creating either directory', () => {
    const executableDirectory = path.dirname(process.execPath);
    const portableFile = path.join(executableDirectory, portableJsonFileName);
    fs.writeFileSync(portableFile, JSON.stringify({ configDirectory: 'portable' }));
    try {
      expect(resolveConfigDirectory()).to.equal(
        path.join(executableDirectory, 'portable')
      );
      expect(resolveConfigDirectory('custom')).to.equal(
        path.join(executableDirectory, 'custom')
      );
      expect(fs.existsSync(path.join(executableDirectory, 'portable'))).to.equal(false);
      expect(fs.existsSync(path.join(executableDirectory, 'custom'))).to.equal(false);
    } finally {
      fs.unlinkSync(portableFile);
    }
  });

  // This tests relative paths starting from executable directory.
  // Such as "--config-dir=configDirectoryTests/relative"
  it('relative path from executable directory should create custom config directory', () => {
    assignCustomConfigDirectory('configDirectoryTests/relative');

    expect(getConfigDirectory()).to.equal(
      path.join(path.dirname(process.execPath), 'configDirectoryTests/relative')
    );
  });

  // This tests absolute paths starting from root.
  // Such as "--config-dir=/home/user/.config/configDirectoryTests/absolute"
  it('absolute path from root should create custom config directory', () => {
    assignCustomConfigDirectory(
      path.join(path.dirname(process.execPath), 'configDirectoryTests/absolute')
    );

    expect(getConfigDirectory()).to.equal(
      path.join(path.dirname(process.execPath), 'configDirectoryTests/absolute')
    );
  });
});
