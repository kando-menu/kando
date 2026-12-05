//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import crypto from 'crypto';
import fs from 'fs';

import { IPCInfo, IPC_INFO_SCHEMA, IPC_SECRET_BYTES } from './types';

/** Generates a new cryptographically random secret for the IPC server. */
export function generateIPCSecret(): string {
  return crypto.randomBytes(IPC_SECRET_BYTES).toString('base64url');
}

/**
 * Checks whether the given string is the expected secret. Both values are decoded to
 * fixed-length buffers and compared in constant time.
 */
export function isValidIPCSecret(candidate: unknown, expected: string): boolean {
  if (typeof candidate !== 'string' || candidate.length !== expected.length) {
    return false;
  }

  const a = Buffer.from(candidate, 'base64url');
  const b = Buffer.from(expected, 'base64url');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Atomically publishes the IPC info file. The secret is only ever written to a freshly
 * created temporary file in the same directory, which is replaced over the actual info
 * file once it is complete. This also replaces pre-existing files which may have
 * permissive access rights.
 *
 * On Linux and macOS, the temporary file is created with owner-only permissions (0600)
 * before any data is written. On Windows, the POSIX mode is meaningless: the file
 * inherits the permissions of its parent directory. Explicit ACLs are not set, so cross-
 * user secrecy is not guaranteed there.
 *
 * Errors are rethrown without including the file contents.
 *
 * @param infoPath The path of the info file.
 * @param info The info to publish.
 */
export function publishIPCInfo(infoPath: string, info: IPCInfo) {
  const temporaryPath = `${infoPath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  let fd: number | undefined;

  try {
    // The 'wx' flag guarantees that we never write into a pre-existing file.
    fd = fs.openSync(temporaryPath, 'wx', 0o600);
    fs.writeSync(fd, JSON.stringify(info, null, 2));
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(temporaryPath, infoPath);
  } catch (error) {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore, we are already handling an error.
      }
    }
    try {
      fs.rmSync(temporaryPath, { force: true });
    } catch {
      // Ignore, we are already handling an error.
    }
    throw error;
  }
}

/**
 * Removes the IPC info file, but only if it still contains the given secret. This avoids
 * deleting the information published by another running instance.
 *
 * @param infoPath The path of the info file.
 * @param secret The secret of the instance which wants to remove its info.
 */
export function removeIPCInfo(infoPath: string, secret: string) {
  try {
    const info = IPC_INFO_SCHEMA.parse(JSON.parse(fs.readFileSync(infoPath, 'utf-8')));
    if (info.secret === secret) {
      fs.rmSync(infoPath, { force: true });
    }
  } catch {
    // The file is missing, unreadable or belongs to someone else. Nothing to do.
  }
}
