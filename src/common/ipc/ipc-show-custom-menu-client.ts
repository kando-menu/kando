//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { EventEmitter } from 'events';

import * as IPCTypes from './types';
import { TypedEventEmitter, MenuInteractionType, RootMenuItem } from '..';
import { IPCClientSocket, connectAndAuthenticate } from './ipc-client-connection';

/** These events are emitted by the IPC client when menu interactions occur. */
type IPCShowCustomMenuClientEvents = {
  interaction: [type: MenuInteractionType, path: number[]];
  error: [error: IPCTypes.IPCErrorReason];
};

/**
 * IPCShowCustomMenuClient provides a reference implementation for connecting to the Kando
 * IPC server via WebSockets in order to open custom menus. It handles menu requests and
 * event emission for menu interactions. This class is used by Kando only in tests.
 *
 * Usage:
 *
 *     // Port, API version, and secret must match the ones in ipc-info.json
 *     const client = new IPCShowCustomMenuClient(12345, 3, secret);
 *     await client.init();
 *     client.showMenu(menuItem);
 *     client.on('interaction', (type, path) => { ... });
 *     client.on('error', (error) => { ... });
 */
export class IPCShowCustomMenuClient extends (EventEmitter as new () => TypedEventEmitter<IPCShowCustomMenuClientEvents>) {
  private ws: IPCClientSocket | null = null;

  /**
   * This is the API version of the client. With Kando 3.0.0, the API changed in a
   * backwards-incompatible way, so it has been bumped to version 2. Version 3 added the
   * mandatory authentication handshake.
   */
  private clientApiVersion = 3;

  /**
   * Constructs a new IPCShowCustomMenuClient instance.
   *
   * @param serverPort The port used by the IPC server.
   * @param serverApiVersion The API version supported by the server, for compatibility
   *   checks.
   * @param serverSecret The secret published by the server in ipc-info.json. It is a
   *   bearer credential and must not be logged or put into URLs.
   */
  constructor(
    private serverPort: number,
    private serverApiVersion: number,
    private serverSecret: string
  ) {
    super();
  }

  /**
   * Initializes the IPC client by connecting to the WebSocket server and authenticating
   * with the secret. Resolves once the server has acknowledged the authentication, or
   * rejects with the decline reason if the connection fails, the secret is rejected, or
   * the server does not answer in time.
   *
   * @returns A promise resolving when the client is connected and authenticated.
   */
  public async init(): Promise<void> {
    if (this.clientApiVersion !== this.serverApiVersion) {
      throw IPCTypes.IPCErrorReason.eVersionNotSupported;
    }

    this.ws = await connectAndAuthenticate(
      this.serverPort,
      this.serverSecret,
      (message) => this.handleMessage(message),
      (reason) => this.emit('error', reason)
    );
  }

  private handleMessage(message: unknown): void {
    if (IPCTypes.MENU_INTERACTION_MESSAGE.safeParse(message).success) {
      const { interaction, path } = message as IPCTypes.MenuInteractionMessage;
      this.emit('interaction', interaction, path);
    } else if (IPCTypes.ERROR_MESSAGE.safeParse(message).success) {
      const errorMessage = message as IPCTypes.ErrorMessage;
      console.error(`IPC Error (${errorMessage.reason}): ${errorMessage.description}`);
      this.emit('error', errorMessage.reason);
    }
  }

  /**
   * Sends a show-custom-menu request to the IPC server. The menu structure must conform
   * to the RootMenuItem type. Emits the 'error' event if the request is malformed or if
   * the client is not connected.
   *
   * @param menu The menu structure to show, as a RootMenuItem object.
   */
  public showMenu(menu: RootMenuItem): void {
    if (!this.ws) {
      this.emit('error', IPCTypes.IPCErrorReason.eNotConnected);
      return;
    }
    this.ws.send(JSON.stringify({ type: 'show-custom-menu', menu }));
  }

  /** Closes the WebSocket connection, allowing tests and processes to exit cleanly. */
  public close(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
