//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Zih-Hong Lin <113508329+zhhngln@users.noreply.github.com>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import { resolveDocumentPortalPath } from '../../src/main/utils/document-portal-path';

describe('Document portal paths', function () {
  const portalPath = '/run/user/1000/doc/abc123/image.png';
  const hostPath = '/home/user/My Pictures/image.png';

  it('looks up the document ID and decodes the host path from Info', async function () {
    const result = await resolveDocumentPortalPath(portalPath, async (id) => {
      expect(id).to.equal('abc123');
      return Buffer.from(hostPath + '\0');
    });
    expect(result).to.equal(hostPath);
  });

  it('preserves the selected path within an exported directory', async function () {
    const directory = '/home/user/Fotografía';
    const exported = '/run/user/42/doc/deadbeef/Fotografía';
    const lookup = async () => Buffer.from(directory + '\0');
    for (const suffix of ['', '/2026/image.png']) {
      expect(await resolveDocumentPortalPath(exported + suffix, lookup)).to.equal(
        directory + suffix
      );
    }
  });

  it('leaves other paths alone without looking them up', async function () {
    let calls = 0;
    const lookup = async () => {
      ++calls;
      throw new Error('Unexpected lookup');
    };

    for (const filePath of [
      hostPath,
      'C:\\Users\\user\\image.png',
      '/run/user/name/doc/abc123/image.png',
      '/run/user/1000/doc/abc123',
      '/run/user/1000/documents/abc123/image.png',
    ]) {
      expect(await resolveDocumentPortalPath(filePath, lookup)).to.equal(filePath);
    }
    expect(calls).to.equal(0);
  });

  it('keeps the selection when Info fails', async function () {
    const result = await resolveDocumentPortalPath(portalPath, async () => {
      throw new Error('Portal unavailable');
    });
    expect(result).to.equal(portalPath);
  });

  it('keeps the selection if Info returns an unusable path', async function () {
    for (const bytes of [
      Buffer.from('relative/image.png\0'),
      Buffer.from('/\xff/image.png\0', 'latin1'),
    ]) {
      expect(await resolveDocumentPortalPath(portalPath, async () => bytes)).to.equal(
        portalPath
      );
    }
  });

  it('does not substitute the registered file for a temporary sibling', async function () {
    const sibling = '/run/user/1000/doc/abc123/temporary.png';
    const lookup = async () => Buffer.from(hostPath + '\0');
    expect(await resolveDocumentPortalPath(sibling, lookup)).to.equal(sibling);
  });
});
