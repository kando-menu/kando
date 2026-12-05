//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Zih-Hong Lin <113508329+zhhngln@users.noreply.github.com>
// SPDX-License-Identifier: MIT

import { execFile } from 'node:child_process';
import { posix } from 'node:path';
import { promisify } from 'node:util';

/** Gets the original path bytes from the Documents portal's Info method. */
async function getDocumentPath(documentId: string): Promise<Uint8Array> {
  const service = 'org.freedesktop.portal.Documents';
  const command = [
    'busctl',
    '--user',
    '--json=short',
    '--',
    'call',
    service,
    '/org/freedesktop/portal/documents',
    service,
    'Info',
    's',
    documentId,
  ];

  // Info is only available on the host, where Kando also runs xdg-open.
  if (process.env.container === 'flatpak') {
    command.unshift('flatpak-spawn', '--host');
  }
  const [program, ...arguments_] = command;
  const { stdout } = await promisify(execFile)(program, arguments_, { timeout: 3000 });
  return Uint8Array.from(JSON.parse(stdout).data[0]);
}

/** Resolves a Linux file picker selection to its host path when possible. */
export async function resolveDocumentPortalPath(
  filePath: string,
  lookup = getDocumentPath
): Promise<string> {
  const entry = /^\/run\/user\/\d+\/doc\/([^/]+)\/([^/]+)/.exec(filePath);
  if (!entry) {
    return filePath;
  }
  const [prefix, documentId, name] = entry;

  try {
    const bytes = await lookup(documentId);
    const [hostPath] = new TextDecoder('utf-8', { fatal: true })
      .decode(bytes)
      .split('\0');
    if (hostPath.startsWith('/') && posix.basename(hostPath) === name) {
      // Info identifies the exported entry. Keep any path inside an exported directory.
      return hostPath + filePath.slice(prefix.length);
    }
  } catch {
    // The portal or its host command may be unavailable.
  }

  // realpath() inside Flatpak can return /run/flatpak/doc, which is sandbox-only.
  return filePath;
}
