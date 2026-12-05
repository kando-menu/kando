//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';
import fs from 'fs-extra';
import os from 'os';
import path from 'path';
import WebSocket from 'ws';

import * as IPCTypes from '../../src/common/ipc/types';
import { IPCServer } from '../../src/common/ipc/ipc-server';
import { IPCObserverClient } from '../../src/common/ipc/ipc-observer-client';
import { IPCShowCustomMenuClient } from '../../src/common/ipc/ipc-show-custom-menu-client';
import { MenuInteractionType } from '../../src/common';

type RawClient = {
  ws: WebSocket;
  messages: Record<string, unknown>[];
  closed: Promise<number>;
};

function connectRaw(port: number): Promise<RawClient> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    const messages: Record<string, unknown>[] = [];
    const closed = new Promise<number>((resolveClose) =>
      ws.on('close', (code) => resolveClose(code))
    );
    ws.on('message', (data) => messages.push(JSON.parse(data.toString())));
    ws.on('open', () => resolve({ ws, messages, closed }));
    ws.on('error', reject);
  });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('IPC Authentication', function () {
  const temporaryDirectory = path.join(os.tmpdir(), 'kando_ipc_auth_test');
  const infoPath = path.join(temporaryDirectory, 'ipc-info.json');
  const readInfo = () => JSON.parse(fs.readFileSync(infoPath, 'utf-8'));
  let server: IPCServer;
  let events: string[];

  const createServer = async (authTimeout?: number) => {
    server = new IPCServer(temporaryDirectory, authTimeout);
    server.on('show-menu', () => events.push('show-menu'));
    server.on('show-custom-menu', () => events.push('show-custom-menu'));
    server.on('start-observing', () => events.push('start-observing'));
    await server.init();
  };

  beforeEach(function () {
    events = [];
    fs.removeSync(temporaryDirectory);
    fs.ensureDirSync(temporaryDirectory);
  });

  afterEach(function () {
    server?.close();
    server = undefined;
    fs.removeSync(temporaryDirectory);
  });

  describe('handshake', function () {
    beforeEach(async function () {
      await createServer();
    });

    it('should acknowledge a valid secret and then serve a named menu request', async function () {
      const raw = await connectRaw(readInfo().port);
      raw.ws.send(JSON.stringify({ type: 'authenticate', secret: readInfo().secret }));
      await wait(100);
      expect(raw.messages).to.deep.equal([{ type: 'authenticated' }]);

      raw.ws.send(JSON.stringify({ type: 'show-menu', name: 'Test' }));
      await wait(100);
      expect(events).to.deep.equal(['show-menu']);
      raw.ws.close();
    });

    const rejected: [string, unknown][] = [
      ['an omitted secret', { type: 'authenticate' }],
      ['a malformed secret', { type: 'authenticate', secret: 42 }],
      ['a wrong secret', { type: 'authenticate', secret: 'A'.repeat(43) }],
      ['an oversized secret', { type: 'authenticate', secret: 'A'.repeat(100000) }],
      ['a request before authentication', { type: 'show-menu', name: 'Test' }],
      [
        'a custom menu before authentication',
        { type: 'show-custom-menu', menu: { type: 'root' } },
      ],
      ['an observer request before authentication', { type: 'start-observing' }],
    ];

    for (const [name, message] of rejected) {
      it(`should close the connection on ${name}`, async function () {
        const raw = await connectRaw(readInfo().port);
        raw.ws.send(JSON.stringify(message));
        expect(await raw.closed).to.equal(1008);

        expect(raw.messages).to.have.length(1);
        expect(raw.messages[0]).to.deep.equal({
          type: 'error',
          reason: IPCTypes.IPCErrorReason.eAuthenticationFailed,
          description: 'Authentication failed',
        });
        expect(events).to.deep.equal([]);
      });
    }

    it('should close the connection on non-JSON data', async function () {
      const raw = await connectRaw(readInfo().port);
      raw.ws.send('not json');
      expect(await raw.closed).to.equal(1008);
      expect(events).to.deep.equal([]);
    });

    it('should not echo the presented secret', async function () {
      const raw = await connectRaw(readInfo().port);
      raw.ws.send(JSON.stringify({ type: 'authenticate', secret: 'canary-secret' }));
      await raw.closed;
      expect(JSON.stringify(raw.messages)).to.not.include('canary-secret');
    });

    it('should not process messages after a failed authentication', async function () {
      const raw = await connectRaw(readInfo().port);
      raw.ws.send(JSON.stringify({ type: 'authenticate', secret: 'wrong' }));
      raw.ws.send(JSON.stringify({ type: 'show-menu', name: 'Test' }));
      await raw.closed;
      expect(events).to.deep.equal([]);
    });

    it('should not emit anything if a client disconnects before authenticating', async function () {
      const raw = await connectRaw(readInfo().port);
      raw.ws.close();
      await raw.closed;
      expect(events).to.deep.equal([]);
    });

    it('should isolate authenticated and unauthenticated clients', async function () {
      const good = new IPCShowCustomMenuClient(
        readInfo().port,
        server.getApiVersion(),
        readInfo().secret
      );
      const bad = await connectRaw(readInfo().port);
      await good.init();

      bad.ws.send(JSON.stringify({ type: 'show-menu', name: 'Test' }));
      await bad.closed;
      expect(events).to.deep.equal([]);

      let interactions = 0;
      good.on('interaction', () => interactions++);
      server.once('start-observing', (id, callback) => {
        callback(MenuInteractionType.eHoverButton, [0]);
      });
      good.showMenu({
        type: 'root',
        name: 'Menu',
        icon: 'icon',
        iconTheme: 'theme',
        children: [],
      });
      await wait(100);
      expect(interactions).to.equal(1);
      expect(bad.messages.some((m) => m.type === 'menu-interaction')).to.be.false;
      good.close();
    });
  });

  it('should close connections which do not authenticate in time', async function () {
    await createServer(100);
    const raw = await connectRaw(readInfo().port);
    expect(await raw.closed).to.equal(1008);
    expect(raw.messages[0]).to.have.property(
      'reason',
      IPCTypes.IPCErrorReason.eAuthenticationTimeout
    );
  });

  it('should rotate the secret on every start and reject stale secrets', async function () {
    await createServer();
    const first = readInfo();
    server.close();

    await createServer();
    const second = readInfo();
    expect(second.secret).to.not.equal(first.secret);

    const raw = await connectRaw(second.port);
    raw.ws.send(JSON.stringify({ type: 'authenticate', secret: first.secret }));
    expect(await raw.closed).to.equal(1008);
  });

  describe('reference clients', function () {
    beforeEach(async function () {
      await createServer();
    });

    it('should reject a wrong secret', async function () {
      const info = readInfo();
      for (const secret of ['A'.repeat(43), '', undefined]) {
        for (const client of [
          new IPCShowCustomMenuClient(info.port, info.apiVersion, secret),
          new IPCObserverClient(info.port, info.apiVersion, secret),
        ]) {
          let reason: unknown;
          await client.init().catch((r) => (reason = r));
          expect(reason).to.equal(IPCTypes.IPCErrorReason.eAuthenticationFailed);
          client.close();
        }
      }
    });

    it('should only resolve after authentication and send nothing before', async function () {
      const info = readInfo();
      const observer = new IPCObserverClient(info.port, info.apiVersion, info.secret);
      await observer.init();
      observer.startObserving();
      await wait(100);
      expect(events).to.deep.equal(['start-observing']);
      observer.close();
    });

    it('should reject if the server goes away during the handshake', async function () {
      const info = readInfo();
      server.close();
      const client = new IPCObserverClient(info.port, info.apiVersion, info.secret);
      let reason: unknown;
      await client.init().catch((r) => (reason = r));
      expect(reason).to.equal(IPCTypes.IPCErrorReason.eConnectionFailed);
    });
  });

  describe('info file', function () {
    const posixIt = process.platform === 'win32' ? it.skip : it;

    posixIt('should be created with owner-only permissions', async function () {
      await createServer();
      expect(fs.statSync(infoPath).mode & 0o777).to.equal(0o600);
    });

    posixIt('should replace a pre-existing permissive file', async function () {
      fs.writeFileSync(infoPath, '{"port":1,"apiVersion":1}', { mode: 0o666 });
      fs.chmodSync(infoPath, 0o666);
      await createServer();
      expect(fs.statSync(infoPath).mode & 0o777).to.equal(0o600);
      expect(readInfo().secret).to.have.length(IPCTypes.IPC_SECRET_LENGTH);
    });

    it('should contain a valid info object and no temporary files', async function () {
      await createServer();
      const info = IPCTypes.IPC_INFO_SCHEMA.parse(readInfo());
      expect(info.port).to.equal(server.getPort());
      expect(info.secret).to.equal(server.getSecret());
      expect(fs.readdirSync(temporaryDirectory)).to.deep.equal(['ipc-info.json']);
    });

    it('should fail init, leave no server and no secret if publishing fails', async function () {
      // A directory in place of the info file makes the final rename fail.
      fs.ensureDirSync(infoPath);
      server = new IPCServer(temporaryDirectory);
      let message = '';
      await server.init().catch((error) => (message = error.message));

      expect(message).to.include('failed to write');
      expect(server.getSecret()).to.equal(undefined);
      expect(server.getPort()).to.equal(undefined);
      expect(fs.readdirSync(temporaryDirectory)).to.deep.equal(['ipc-info.json']);
    });

    it('should fail init if the directory does not exist', async function () {
      server = new IPCServer(path.join(temporaryDirectory, 'missing'));
      let failed = false;
      await server.init().catch(() => (failed = true));
      expect(failed).to.be.true;
    });

    it('should remove its own info on close but keep info of other instances', async function () {
      await createServer();
      server.close();
      expect(fs.existsSync(infoPath)).to.be.false;

      await createServer();
      const other = { port: 1, apiVersion: 3, secret: 'B'.repeat(43) };
      fs.writeFileSync(infoPath, JSON.stringify(other));
      server.close();
      expect(readInfo()).to.deep.equal(other);
    });
  });
});
