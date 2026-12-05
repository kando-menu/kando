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
import { TypedEventEmitter, MenuInteractionType } from '..';
import { IPCClientSocket, connectAndAuthenticate } from './ipc-client-connection';

/** These events are emitted by the IPC client when menu interactions occur. */
type IPCObserverClientEvents = {
  interaction: [type: MenuInteractionType, path: number[]];
  error: [error: IPCTypes.IPCErrorReason];
};

/**
 * IPCObserverClient provides a reference implementation for connecting to the Kando IPC
 * server via WebSockets in order to listen for menu interaction. This is useful in
 * scenarios where you want to respond to user actions in the menu, like for example
 * providing haptic feedback. This class is not used by Kando itself but can serve as a
 * template for plugin authors.
 *
 * Usage:
 *
 *     // Port, API version, and secret must match the ones in ipc-info.json
 *     const client = new IPCObserverClient(12345, 3, secret);
 *     await client.init();
 *     client.startObserving();
 *     client.on('interaction', (type, path) => { ... });
 *     client.stopObserving();
 */
export class IPCObserverClient extends (EventEmitter as new () => TypedEventEmitter<IPCObserverClientEvents>) {
  private ws: IPCClientSocket | null = null;

  /**
   * This is the API version of the client. With Kando 3.0.0, the API changed in a
   * backwards-incompatible way, so it has been bumped to version 2. Version 3 added the
   * mandatory authentication handshake.
   */
  private clientApiVersion = 3;

  /**
   * Constructs a new IPCObserverClient instance.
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

  /** Sends a message to the server to start observing menu interactions. */
  public startObserving(): void {
    if (!this.ws) {
      this.emit('error', IPCTypes.IPCErrorReason.eNotConnected);
      return;
    }
    this.ws.send(JSON.stringify({ type: 'start-observing' }));
  }

  /** Sends a message to the server to stop observing menu interactions. */
  public stopObserving(): void {
    if (!this.ws) {
      this.emit('error', IPCTypes.IPCErrorReason.eNotConnected);
      return;
    }
    this.ws.send(JSON.stringify({ type: 'stop-observing' }));
  }

  /**
   * Closes the WebSocket connection, allowing tests and processes to exit cleanly. It is
   * not required to call `stopObserving()` before closing, as this will automatically be
   * handled by the server when the connection is closed.
   */
  public close(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
