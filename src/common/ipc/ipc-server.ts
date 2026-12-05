//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { EventEmitter } from 'events';
import WebSocket, { WebSocketServer } from 'ws';
import { AddressInfo } from 'net';
import path from 'path';
import * as IPCTypes from './types';
import {
  generateIPCSecret,
  isValidIPCSecret,
  publishIPCInfo,
  removeIPCInfo,
} from './ipc-info-file';

import { TypedEventEmitter, MenuInteractionType, RootMenuItem } from '..';

export type IPCCallback = (interaction: MenuInteractionType, path: number[]) => void;

/** These events are emitted by the IPC server when clients send requests. */
type IPCServerEvents = {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  'show-menu': [name: string];
  // eslint-disable-next-line @typescript-eslint/naming-convention
  'show-custom-menu': [menu: RootMenuItem];
  // eslint-disable-next-line @typescript-eslint/naming-convention
  'start-observing': [observerID: number, callback: IPCCallback];
  // eslint-disable-next-line @typescript-eslint/naming-convention
  'stop-observing': [observerID: number];
};

/**
 * IPCServer listens for WebSocket connections on localhost and emits events when one of
 * the {@link IPCServerEvents} is received. It allows reporting menu selections back to the
 * client via the WebSocket.
 *
 * Every connection has to authenticate first: The server generates a random secret each
 * time it starts and publishes it together with the port in ipc-info.json. A client must
 * send an authenticate message containing this secret as its first message and wait for
 * the authenticated acknowledgment. Connections which send anything else first, present a
 * wrong secret, or do not authenticate in time are closed. Unauthenticated connections
 * never cause any events to be emitted and never receive any menu events.
 *
 * This class is an event emitter that emits the following events:
 *
 * - 'show-menu': Emitted when a valid show-menu request is received from a client. The
 *   event handler receives the name of the menu to show.
 * - 'show-custom-menu': Emitted when a valid show-custom-menu request is received from a
 *   client. The event handler receives the menu to show and callbacks for selection,
 *   hover, and close events.
 * - 'start-observing': Emitted when a client requests to start observing menu events.
 * - 'stop-observing': Emitted when a client requests to stop observing menu events or
 *   disconnects.
 */
export class IPCServer extends (EventEmitter as new () => TypedEventEmitter<IPCServerEvents>) {
  /**
   * The protocol version supported by this server. Clients must match this version. With
   * Kando 3.0.0, the API changed in a backwards-incompatible way, so it has been bumped
   * to version 2. Version 3 added the mandatory authentication handshake.
   */
  private static readonly cAPIVersion = 3;

  /** The maximum size of a message accepted from a client. */
  private static readonly cMaxPayload = 16 * 1024 * 1024;

  /** The maximum size of a message accepted from a client which is not yet authenticated. */
  private static readonly cMaxUnauthenticatedPayload = 1024;

  /**
   * The WebSocket server instance. It is initialized in init() and closed in close(). It
   * is undefined when the server is not running.
   */
  private wss: WebSocketServer | undefined;

  /**
   * The port the server is listening on. It is assigned by the OS when the server starts
   * (port 0) and is written to ipc-info.json for clients to discover. It is undefined
   * until the server is initialized.
   */
  private port: number | undefined;

  /**
   * The secret clients have to present to authenticate. It is generated anew whenever the
   * server is initialized. It must never be logged.
   */
  private secret: string | undefined;

  /**
   * The path to the ipc-info.json file where the server writes its port, API version, and
   * secret for clients to discover. It is derived from the infoDirectory provided in the
   * constructor.
   */
  private infoPath: string;

  /**
   * Whenever a client registers as an observer, it is assigned a unique observer ID. This
   * counter is used to generate those IDs.
   */
  private nextObserverID = 1;

  /**
   * Creates a new IPCServer. Call init() to start listening for connections.
   *
   * @param infoDirectory The directory where ipc-info.json with the port info will be
   *   stored. Usually, this is Kando's config directory.
   * @param authTimeout The time in milliseconds a client has to authenticate. This is
   *   only meant to be changed in tests.
   */
  constructor(
    private infoDirectory: string,
    private authTimeout = IPCTypes.IPC_AUTHENTICATION_TIMEOUT
  ) {
    super();

    // Path to the file where the server writes its port for clients to discover.
    this.infoPath = path.join(this.infoDirectory, 'ipc-info.json');
  }

  /**
   * Initializes the WebSocket server and waits until it is listening.
   *
   * Writes the port, API version, and a fresh secret to ipc-info.json for clients to
   * discover. The port is chosen by the OS (port 0), ensuring no conflicts. The server
   * only listens on localhost for security reasons.
   *
   * If the info file cannot be published, the server is shut down again and the returned
   * promise is rejected, so that there is never a running server which clients cannot
   * authenticate with.
   *
   * @returns A promise that resolves when the server is ready.
   */
  public async init(): Promise<void> {
    const secret = generateIPCSecret();

    // Start a WebSocket server on localhost, random port.
    const wss = new WebSocketServer({
      host: '127.0.0.1',
      port: 0,
      maxPayload: IPCServer.cMaxPayload,
    });
    wss.on('connection', (ws) => this.handleConnection(ws, secret));

    await new Promise<void>((resolve, reject) => {
      wss.once('listening', resolve);
      wss.once('error', reject);
    });

    wss.on('error', (error) => {
      console.error('IPCServer error:', error.message);
    });

    // Retrieve the assigned port and publish it together with the secret.
    const port = (wss.address() as AddressInfo).port;
    try {
      publishIPCInfo(this.infoPath, {
        port,
        apiVersion: IPCServer.cAPIVersion,
        secret,
      });
    } catch (error) {
      for (const client of wss.clients) {
        client.terminate();
      }
      wss.close();
      throw new Error(
        `IPCServer failed to write ${this.infoPath}: ${(error as NodeJS.ErrnoException).code ?? 'unknown error'}`
      );
    }

    this.wss = wss;
    this.port = port;
    this.secret = secret;

    console.log(
      `Listening for IPC requests on ws://127.0.0.1:${this.port}. Learn more on https://kando.menu/ipc-interface/.`
    );
  }

  /** Closes the WebSocket server, allowing tests and processes to exit cleanly. */
  public close(): void {
    if (this.wss) {
      for (const client of this.wss.clients) {
        client.terminate();
      }
      this.wss.close();
      this.wss = undefined;
    }

    if (this.secret) {
      removeIPCInfo(this.infoPath, this.secret);
      this.secret = undefined;
    }
  }

  /** Returns the port the server is listening on. */
  public getPort(): number | undefined {
    return this.port;
  }

  /** Returns the API version supported by this server. */
  public getApiVersion(): number {
    return IPCServer.cAPIVersion;
  }

  /**
   * Returns the secret clients have to present to authenticate. This is only meant to be
   * handed to Kando's own renderer processes and must never be logged.
   */
  public getSecret(): string | undefined {
    return this.secret;
  }

  /**
   * Handles a new WebSocket connection and the full IPC protocol for that client.
   *
   * This method is responsible for:
   *
   * - Authenticating the client before anything else is processed.
   * - Validating all incoming messages using zod schemas.
   * - Emitting {@link IPCServerEvents} for valid requests, with callbacks for menu
   *   selection, hover, and close events.
   * - Sending appropriate error messages for malformed requests.
   *
   * @param ws The connected WebSocket instance.
   * @param secret The secret the client has to present.
   */
  private handleConnection(ws: WebSocket, secret: string) {
    let authenticated = false;

    // Declines the connection. The description is deliberately generic and never contains
    // anything received from the client.
    const rejectConnection = (reason: IPCTypes.IPCErrorReason, description: string) => {
      clearTimeout(authTimer);
      const errorMessage: IPCTypes.ErrorMessage = { type: 'error', reason, description };
      try {
        ws.send(JSON.stringify(errorMessage));
      } catch {
        // The connection is going away anyway.
      }
      ws.close(1008, reason);
      setTimeout(() => ws.terminate(), 1000).unref();
    };

    const authTimer = setTimeout(() => {
      rejectConnection(
        IPCTypes.IPCErrorReason.eAuthenticationTimeout,
        'Authentication timed out'
      );
    }, this.authTimeout);

    let observerID = -1; // Will be assigned if the client registers as an observer.

    const stopObserving = () => {
      this.emit('stop-observing', observerID);
      observerID = -1;
    };

    const startObserving = (oneTime: boolean) => {
      if (oneTime) {
        // For one-time observers, we use an observer ID of 0.
        observerID = 0;
      } else {
        observerID = this.nextObserverID++;
      }

      this.emit(
        'start-observing',
        observerID,
        (interaction: MenuInteractionType, path: number[]) => {
          const message: IPCTypes.MenuInteractionMessage = {
            type: 'menu-interaction',
            interaction,
            path,
          };

          ws.send(JSON.stringify(message));

          if (oneTime && interaction === 'closeMenu') {
            stopObserving();
          }
        }
      );
    };

    ws.on('message', (data) => {
      if (!authenticated) {
        const raw = data.toString();
        let message: unknown;
        try {
          if (raw.length > IPCServer.cMaxUnauthenticatedPayload) {
            throw new Error('Message too large');
          }
          message = JSON.parse(raw);
        } catch {
          message = undefined;
        }

        const parsed = IPCTypes.AUTHENTICATE_MESSAGE.safeParse(message);
        if (!parsed.success || !isValidIPCSecret(parsed.data.secret, secret)) {
          rejectConnection(
            IPCTypes.IPCErrorReason.eAuthenticationFailed,
            'Authentication failed'
          );
          return;
        }

        authenticated = true;
        clearTimeout(authTimer);
        const ack: IPCTypes.AuthenticatedMessage = { type: 'authenticated' };
        ws.send(JSON.stringify(ack));
        return;
      }

      let message: unknown;
      try {
        // Parse the incoming message as JSON.
        message = JSON.parse(data.toString());
      } catch (error) {
        // If parsing fails, send an error message and return.
        const errorMessage_: IPCTypes.ErrorMessage = {
          type: 'error',
          reason: IPCTypes.IPCErrorReason.eMalformedRequest,
          description: error.toString(),
        };
        ws.send(JSON.stringify(errorMessage_));
        return;
      }

      // Handle 'show-menu' messages: client requests to show a menu by name.
      const showMenuParse = IPCTypes.SHOW_MENU_MESSAGE.safeParse(message);
      if (showMenuParse.success) {
        const showMenuMessage = showMenuParse.data;
        this.emit('show-menu', showMenuMessage.name);
        return;
      }

      // Handle 'show-custom-menu' messages: client requests to show a menu.
      const showCustomMenuParse = IPCTypes.SHOW_CUSTOM_MENU_MESSAGE.safeParse(message);
      if (showCustomMenuParse.success) {
        const showCustomMenuMessage = showCustomMenuParse.data;
        this.emit('show-custom-menu', showCustomMenuMessage.menu);
        startObserving(true); // One-time observer for this menu interaction.
        return;
      }

      // Handle 'start-observing' messages: client wants to observe menu events.
      const startObservingParse = IPCTypes.START_OBSERVING_MESSAGE.safeParse(message);
      if (startObservingParse.success) {
        // If the client is already an observer, send an error message and return.
        if (observerID !== -1) {
          const errorMessage_: IPCTypes.ErrorMessage = {
            type: 'error',
            reason: IPCTypes.IPCErrorReason.eAlreadyObserving,
            description: 'Client is already registered as an observer',
          };
          ws.send(JSON.stringify(errorMessage_));
          return;
        }

        // Register the client as an observer until it explicitly stops observing or
        // disconnects.
        startObserving(false);

        return;
      }

      // Handle 'stop-observing' messages: client wants to stop observing menu events.
      const stopObservingParse = IPCTypes.STOP_OBSERVING_MESSAGE.safeParse(message);
      if (stopObservingParse.success) {
        // If the client is not currently an observer, send an error message and return.
        if (observerID === -1) {
          const errorMessage: IPCTypes.ErrorMessage = {
            type: 'error',
            reason: IPCTypes.IPCErrorReason.eNotObserving,
            description: 'Client is not registered as an observer',
          };
          ws.send(JSON.stringify(errorMessage));
          return;
        }

        stopObserving();

        return;
      }

      // If the message type is not recognized, send an error.
      const errorMessage: IPCTypes.ErrorMessage = {
        type: 'error',
        reason: IPCTypes.IPCErrorReason.eMalformedRequest,
        description: 'Unknown or malformed message',
      };
      ws.send(JSON.stringify(errorMessage));
    });

    // Stop observing if the client disconnects.
    ws.on('close', () => {
      clearTimeout(authTimer);
      if (observerID !== -1) {
        this.emit('stop-observing', observerID);
      }
    });
  }
}
