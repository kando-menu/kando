//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import * as IPCTypes from './types';
import { createCrossWebSocket } from './cross-websocket';

export type IPCClientSocket = ReturnType<typeof createCrossWebSocket>;

/**
 * Connects to the Kando IPC server and performs the authentication handshake: The secret
 * from ipc-info.json is sent as the very first message and the returned promise only
 * resolves once the server has acknowledged it. Both reference clients use this
 * function.
 *
 * The secret is only ever sent over the WebSocket. It is never put into the URL and never
 * logged.
 *
 * @param port The port of the IPC server.
 * @param secret The secret from ipc-info.json.
 * @param onMessage Called for every parsed message received after authentication.
 * @param onError Called if an error occurs after the connection was established.
 * @returns A promise resolving with the authenticated socket. It rejects with an
 *   {@link IPCTypes.IPCErrorReason} if the connection fails, the credentials are invalid,
 *   or the handshake does not complete in time. In this case, the socket is closed.
 */
export function connectAndAuthenticate(
  port: number,
  secret: string,
  onMessage: (message: unknown) => void,
  onError: (reason: IPCTypes.IPCErrorReason) => void
): Promise<IPCClientSocket> {
  return new Promise((resolve, reject) => {
    if (typeof secret !== 'string' || secret.length === 0) {
      reject(IPCTypes.IPCErrorReason.eAuthenticationFailed);
      return;
    }

    const ws = createCrossWebSocket(`ws://127.0.0.1:${port}`);
    let settled = false;

    const fail = (reason: IPCTypes.IPCErrorReason) => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);

      ws.onopen = undefined;
      ws.onmessage = undefined;
      ws.onerror = undefined;
      ws.onclose = undefined;

      try {
        ws.close();
      } catch {
        // Nothing to clean up.
      }

      reject(reason);
    };

    const timer = setTimeout(
      () => fail(IPCTypes.IPCErrorReason.eAuthenticationTimeout),
      IPCTypes.IPC_AUTHENTICATION_TIMEOUT
    );

    ws.onopen = () => {
      const message: IPCTypes.AuthenticateMessage = { type: 'authenticate', secret };
      ws.send(JSON.stringify(message));
    };

    ws.onmessage = (event: { data: string }) => {
      let message: unknown;
      try {
        message = JSON.parse(event.data);
      } catch {
        if (!settled) {
          fail(IPCTypes.IPCErrorReason.eMalformedRequest);
        }
        return;
      }

      if (!settled) {
        if (IPCTypes.AUTHENTICATED_MESSAGE.safeParse(message).success) {
          settled = true;
          clearTimeout(timer);
          resolve(ws);
        } else {
          const error = IPCTypes.ERROR_MESSAGE.safeParse(message);
          fail(
            error.success
              ? error.data.reason
              : IPCTypes.IPCErrorReason.eAuthenticationFailed
          );
        }

        return;
      }

      onMessage(message);
    };

    ws.onerror = () => {
      if (!settled) {
        fail(IPCTypes.IPCErrorReason.eConnectionFailed);
      } else {
        onError(IPCTypes.IPCErrorReason.eMalformedRequest);
      }
    };

    ws.onclose = () => {
      if (!settled) {
        fail(IPCTypes.IPCErrorReason.eConnectionFailed);
      }
    };
  });
}
