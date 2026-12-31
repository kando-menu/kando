//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import { loadGeneralSettings } from '../../src/main/settings/general-settings';
import { GENERAL_SETTINGS_SCHEMA } from '../../src/common/settings-schemata';

describe('general settings migration to V2', () => {
  describe('settings files without a version', () => {
    it('converts a top-level rmbSelectsParent of true to select-parent', () => {
      const result = loadGeneralSettings({ rmbSelectsParent: true });
      expect(result.settings.rightMouseButtonBehavior).to.equal('select-parent');
      expect(result.didMigration).to.equal(true);
      expect(result.settings).to.not.have.property('rmbSelectsParent');
    });

    it('converts a top-level rmbSelectsParent of false to close', () => {
      const result = loadGeneralSettings({ rmbSelectsParent: false });
      expect(result.settings.rightMouseButtonBehavior).to.equal('close');
      expect(result.didMigration).to.equal(true);
      expect(result.settings).to.not.have.property('rmbSelectsParent');
    });

    it('converts a menuOptions.rmbSelectsParent of true to select-parent', () => {
      const result = loadGeneralSettings({ menuOptions: { rmbSelectsParent: true } });
      expect(result.settings.rightMouseButtonBehavior).to.equal('select-parent');
      expect(result.didMigration).to.equal(true);
      expect(result.settings).to.not.have.property('rmbSelectsParent');
    });
  });

  describe('settings files written by Kando 3.0.x', () => {
    it('converts rmbSelectsParent of true to select-parent', () => {
      const result = loadGeneralSettings({ version: '3.0.1', rmbSelectsParent: true });
      expect(result.settings.rightMouseButtonBehavior).to.equal('select-parent');
      expect(result.didMigration).to.equal(true);
      expect(result.settings).to.not.have.property('rmbSelectsParent');
    });

    it('converts rmbSelectsParent of false to close', () => {
      const result = loadGeneralSettings({ version: '3.0.1', rmbSelectsParent: false });
      expect(result.settings.rightMouseButtonBehavior).to.equal('close');
      expect(result.didMigration).to.equal(true);
      expect(result.settings).to.not.have.property('rmbSelectsParent');
    });

    it('ignores V2-only properties from a file with a V1 version', () => {
      const result = loadGeneralSettings({
        version: '3.0.1',
        rightMouseButtonBehavior: 'nothing',
        middleMouseButtonBehavior: 'close',
        toggleShortcutsShortcut: 'Control+Shift+K',
        settingsWindowNativeTitlebar: true,
      });
      expect(result.settings.rightMouseButtonBehavior).to.equal('close');
      expect(result.settings.middleMouseButtonBehavior).to.equal('select');
      expect(result.settings.toggleShortcutsShortcut).to.equal('');
      expect(result.settings.settingsWindowNativeTitlebar).to.equal(false);
    });
  });

  describe('version handling', () => {
    it('converts rmbSelectsParent for files written by Kando 3.0.0', () => {
      const result = loadGeneralSettings({ version: '3.0.0', rmbSelectsParent: true });
      expect(result.settings.rightMouseButtonBehavior).to.equal('select-parent');
      expect(result.settings).to.not.have.property('rmbSelectsParent');
    });

    // Files from 3.1.0 use the V2 schema, so a stale rmbSelectsParent must be ignored and
    // not be converted.
    it('does not convert a stale rmbSelectsParent in a 3.1.0 file', () => {
      const result = loadGeneralSettings({ version: '3.1.0', rmbSelectsParent: true });
      expect(result.settings.rightMouseButtonBehavior).to.equal('close');
      expect(result.settings).to.not.have.property('rmbSelectsParent');
    });

    it('does not throw for a malformed version string', () => {
      const result = loadGeneralSettings({ version: 'garbage' });
      expect(result.settings.rightMouseButtonBehavior).to.equal('close');
      expect(result.settings.middleMouseButtonBehavior).to.equal('select');
      expect(result.didMigration).to.equal(true);
    });

    it('does not mutate the given content', () => {
      const content = {
        version: '3.0.1',
        rmbSelectsParent: true,
        middleMouseButtonBehavior: 'close',
      };
      const copy = JSON.parse(JSON.stringify(content));
      loadGeneralSettings(content);
      expect(content).to.deep.equal(copy);
    });
  });

  describe('settings files written by Kando 3.1.0', () => {
    it('parses the new properties directly', () => {
      const result = loadGeneralSettings({
        version: '3.1.0',
        rightMouseButtonBehavior: 'select',
        middleMouseButtonBehavior: 'select-parent',
      });
      expect(result.settings.rightMouseButtonBehavior).to.equal('select');
      expect(result.settings.middleMouseButtonBehavior).to.equal('select-parent');
    });
  });

  describe('defaults', () => {
    it('closes the menu on right click and selects on middle click', () => {
      const result = loadGeneralSettings({ version: '3.1.0' });
      expect(result.settings.rightMouseButtonBehavior).to.equal('close');
      expect(result.settings.middleMouseButtonBehavior).to.equal('select');
    });
  });

  describe('windowsVrrWorkaround', () => {
    it('defaults to disabled for V1 and V2 settings', () => {
      for (const version of ['3.0.1', '3.1.0']) {
        expect(loadGeneralSettings({ version }).settings.windowsVrrWorkaround).to.equal(
          false
        );
      }
    });

    it('preserves the enabled value in V2 settings', () => {
      const { settings } = loadGeneralSettings({
        version: '3.1.0',
        windowsVrrWorkaround: true,
      });
      expect(
        loadGeneralSettings(JSON.parse(JSON.stringify(settings))).settings
          .windowsVrrWorkaround
      ).to.equal(true);
    });

    it('ignores the V2-only property in V1 settings', () => {
      const { settings } = loadGeneralSettings({
        version: '3.0.1',
        windowsVrrWorkaround: true,
      });
      expect(settings.windowsVrrWorkaround).to.equal(false);
    });
  });

  describe('toggleShortcutsShortcut', () => {
    const shortcut = 'Control+Shift+K';

    it('keeps the value in a file written by Kando 3.1.0', () => {
      const result = loadGeneralSettings({
        version: '3.1.0',
        toggleShortcutsShortcut: shortcut,
      });
      expect(result.settings.toggleShortcutsShortcut).to.equal(shortcut);
    });

    it('keeps the value when the loaded settings are saved and loaded again', () => {
      const first = loadGeneralSettings({
        version: '3.1.0',
        toggleShortcutsShortcut: shortcut,
      });
      const saved = JSON.parse(JSON.stringify(first.settings));
      const second = loadGeneralSettings(saved);
      const third = loadGeneralSettings(JSON.parse(JSON.stringify(second.settings)));

      expect(second.settings.toggleShortcutsShortcut).to.equal(shortcut);
      expect(third.settings.toggleShortcutsShortcut).to.equal(shortcut);
    });

    it('keeps an empty value empty', () => {
      const result = loadGeneralSettings({
        version: '3.1.0',
        toggleShortcutsShortcut: '',
      });
      expect(result.settings.toggleShortcutsShortcut).to.equal('');
    });

    it('uses the schema default if the property is missing', () => {
      const defaults = GENERAL_SETTINGS_SCHEMA.parse({});

      for (const version of ['3.0.1', '3.1.0']) {
        const result = loadGeneralSettings({ version });
        expect(result.settings.toggleShortcutsShortcut).to.equal(
          defaults.toggleShortcutsShortcut
        );
      }
    });

    it('does not affect the mouse button settings', () => {
      const result = loadGeneralSettings({
        version: '3.1.0',
        toggleShortcutsShortcut: shortcut,
        rightMouseButtonBehavior: 'select',
      });
      expect(result.settings.rightMouseButtonBehavior).to.equal('select');
      expect(result.settings.middleMouseButtonBehavior).to.equal('select');
    });
  });
});
