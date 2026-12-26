//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: jssrom <154643061+jssrom@users.noreply.github.com>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';
import fs from 'fs';
import os from 'os';
import path from 'path';

import type { ExecuteCommandAction } from '../../src/common';
import type { KandoApp } from '../../src/main/app';
import { execute } from '../../src/main/actions/execute-command';

describe('Execute Command action', function () {
  let temporaryDirectory: string;
  let prefix: string;

  beforeEach(function () {
    // The commands below use the syntax of a POSIX shell.
    if (process.platform === 'win32') {
      this.skip();
    }

    temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'kando-command-'));

    // This works similar to 'uwsm app --'. It prints 'prefixed: ' and then runs whatever
    // comes after the '--'.
    const script = path.join(temporaryDirectory, 'launcher');
    fs.writeFileSync(script, '#!/bin/sh\nprintf "prefixed: "\nshift\nexec "$@"\n');
    fs.chmodSync(script, 0o755);
    prefix = `${script} --`;
  });

  afterEach(function () {
    if (temporaryDirectory) {
      fs.rmSync(temporaryDirectory, { recursive: true, force: true });
    }
  });

  /** Runs the action with the given command prefix and returns the command's output. */
  const getOutput = async (
    commandPrefix: string,
    options: Partial<ExecuteCommandAction> = {}
  ): Promise<string> => {
    const app = {
      getGeneralSettings: () => ({ get: () => commandPrefix }),
      getLastWMInfo: () => ({
        appName: 'test-app',
        windowName: 'test-window',
        pointerX: 1,
        pointerY: 2,
      }),
    } as unknown as KandoApp;

    // The action does not wait for the command. So we move the output to its final
    // location once it is complete and wait for this file to appear.
    const partial = path.join(temporaryDirectory, 'partial');
    const complete = path.join(temporaryDirectory, 'complete');

    await execute(
      {
        type: 'execute-command',
        command: `printf "%s" "{{app_name}}" > "${partial}" && mv "${partial}" "${complete}"`,
        detached: true,
        isolated: false,
        ignorePrefix: false,
        ...options,
      },
      app
    );

    while (!fs.existsSync(complete)) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    return fs.readFileSync(complete, 'utf8');
  };

  it('should run the command as it is if there is no prefix', async function () {
    expect(await getOutput('')).to.equal('test-app');
  });

  it('should ignore a prefix which contains only whitespace', async function () {
    expect(await getOutput('  ')).to.equal('test-app');
  });

  it('should put the prefix in front of the command', async function () {
    expect(await getOutput(prefix)).to.equal('prefixed: test-app');
  });

  it('should use the prefix for commands which are not detached', async function () {
    expect(await getOutput(prefix, { detached: false })).to.equal('prefixed: test-app');
  });

  it('should not use the prefix if the action ignores it', async function () {
    expect(await getOutput(prefix, { ignorePrefix: true })).to.equal('test-app');
  });
});
