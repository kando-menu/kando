<!--
SPDX-FileCopyrightText: Simon Schneegans <code@simonschneegans.de>
SPDX-License-Identifier: CC-BY-4.0

Added      - for new features.
Changed    - for changes in existing functionality.
Deprecated - for soon-to-be removed features.
Removed    - for now removed features.
Fixed      - for any bug fixes.
Security   - in case of vulnerabilities.
-->

<img src="img/banner01.png"></img>

# Changelog of Kando

Kando uses [semantic versioning](https://semver.org).
This changelog follows the rules of [Keep a Changelog](http://keepachangelog.com/).
The [Unreleased] section contains changes which are not released yet. If you want to test these changes, you can [build Kando from source](https://kando.menu/compile-from-source/).

## [unreleased]

**Release Date:** TBD

### :tada: Added

- The right and the middle mouse button can now be configured in the General Settings. Each can either do nothing, select the item like a left click, close the menu, or navigate up one level. This replaces the old "Right mouse button selects parent" checkbox; its value is migrated automatically. Also, the gamepad close button now always closes the menu; it used to go up one level if the old checkbox was enabled. Thanks to [@grujicdd](https://github.com/grujicdd) for this contribution!
- Buttons, submenus, and the root item (its center) now have two new workflows: the scroll-up- and the scroll-down-workflow. They get executed when you scroll the mouse wheel while hovering over the item. This can be used, for instance, to change the volume or the brightness. Thanks to [Arslan-TR](https://github.com/Arslan-TR) for this contribution!
- Added a new action type which can be used to **send messages to TCP servers**. This is useful for controlling applications which use Telnet or other simple line-based protocols. Thanks to [@TheNetherWatcher](https://github.com/TheNetherWatcher) for contributing this feature!
- Added a backend for the [Umbriel](https://github.com/noctalia-dev/umbriel) Wayland compositor. Thanks to [@wl-chuang](https://github.com/wl-chuang) for the contribution!
- Added a backend for the [Sway](https://swaywm.org) Wayland compositor. Shortcuts have to be bound in your Sway config, which also needs a window rule for the menu. Thanks to [@TimotheeDvt](https://github.com/TimotheeDvt) for the contribution!
- Added a **global shortcut which temporarily disables all other shortcuts** of Kando or re-enables them. It does the same as the corresponding tray menu entry and can be configured in the General Settings right below "Lazy initialization". Thanks to [@steoty](https://github.com/steoty) for this contribution!
- The parent branches of the Neon Lights theme are now faded out, making it easier to distinguish the active path from older branches.
- Added an option to use the **native title bar** for the settings window. This is useful on desktop environments where Kando's own window buttons do not match the configured button layout. The option can be enabled in the General Settings. Thanks to [@chiradeep-varma](https://github.com/chiradeep-varma) for this contribution!
- Added a `--list-menus` command-line option which lists all available menus as a JSON array. Thanks to [@LitoMore](https://github.com/LitoMore) for this contribution!
- Added a **command prefix** to the Advanced Menu Options in the General Settings. It is put in front of all commands which are executed by menu items. This can be used, for instance, to launch all apps with `uwsm app --`. Individual commands can ignore the prefix. Thanks to [@jssrom](https://github.com/jssrom) for this contribution!
- Added an **SF Symbols icon theme on macOS**. It contains all symbols which are available on your macOS version and draws them in the text color of the menu theme. Thanks to [@tncraft2011-webdeveloper](https://github.com/tncraft2011-webdeveloper) for this contribution!
- Added an **All Icons** entry to the icon picker. It shows the icons of all themes at once, so you can search for an icon without switching between the themes. Thanks to [@joshsegatt](https://github.com/joshsegatt) for this contribution!
- Added an option on Windows to **prevent stuttering in borderless-windowed games** on G-Sync or other variable refresh rate (VRR) displays. If enabled, the menu window is fully hidden when not in use. It is disabled by default and can be enabled in the General Settings.

### :wrench: Changed

- On macOS, the Simulate Hotkey and the Execute Macro actions now show `OptionLeft` and `CommandLeft` instead of `AltLeft` and `MetaLeft`. The stored key codes are unchanged. Thanks to [@skanpaul](https://github.com/skanpaul) for this contribution!
- The default file names of backups created in the General Settings now **contain the current date and time**. Also, the backup and restore dialogs now open in the directory which was used for the last backup. Thanks to [@tiepviet](https://github.com/tiepviet) for the contribution!
- Recording a macro no longer clears the already recorded keys. New keys are now inserted at the cursor position, so a long macro can be recorded piece by piece. Thanks to [@emirmrkaljevic](https://github.com/emirmrkaljevic) for the contribution!
- The search field of the app picker is now focused when the picker opens, so you can start typing right away.
- Updated many dependencies to their latest versions. Feel free to report any issues you encounter!
- Many translation updates: **Thanks to all the contributors!**

### :lock: Security

- The IPC interface now **requires authentication**. Previously, any local process (and any web page able to reach the loopback device and guess the correct port) could connect to Kando's WebSocket server and show menus, which may contain executable workflows. Kando now generates a fresh random secret on every start and stores it in `ipc-info.json` with owner-only permissions on Linux and macOS. Clients must send it in an `authenticate` message and wait for the `authenticated` acknowledgment before using any other request. This is a breaking change which bumps the IPC API version to 3. See the [documentation](https://kando.menu/ipc-interface/) for details and migration examples. On Windows, the file inherits the permissions of its directory, so cross-user secrecy is not guaranteed.
- If the IPC interface cannot be started, for instance because `ipc-info.json` cannot be written, it is now disabled and a notification is shown. All other features keep working.

### :bug: Fixed

- Fixed an issue where a menu item with a fixed angle could become impossible to select if it pointed in the same direction as the parent link. Thanks to [@MohitDesabathina](https://github.com/MohitDesabathina) for this fix!
- Fixed an issue on macOS where opening a menu switched to a different desktop after a fullscreen application had been closed or had left fullscreen mode. Thanks to [@uhuwu](https://github.com/uhuwu) for this fix!
- Made sure that older menu branches are always drawn below newer ones. Thanks to [@nruir](https://github.com/nruir) for this fix!
- Settings now selects the last opened menu even when multiple menus share the same name. Thanks to [@pcbeingused33](https://github.com/pcbeingused33) for this fix!
- Icons of apps installed while Kando is running now show up in the menu once the settings window has been opened, instead of only after a restart of Kando. Thanks to [@Roshan1299](https://github.com/Roshan1299) for the fix!
- The Flatpak file picker now saves the original path for Open File actions when the document portal can resolve the selected file or folder. Thanks to [@zhhngln](https://github.com/zhhngln) for the fix!
- Fixed migrated Paste Text items using Ctrl+V instead of Cmd+V on macOS. Thanks to [@pcbeingused33](https://github.com/pcbeingused33) for this fix!
- Fixed an issue which caused the link to the config-file directory in the Backup & Restore page of the General-Settings Dialog to not work.
- Open-File actions now only change the menu item's name if the user selects a different file path than before. This reduces the risk of accidentally overriding a custom item name. Thanks to [@HaseebUllahButt](https://github.com/HaseebUllahButt) for this fix!
- Corrupted settings files with invalid JSON are now backed up before Kando restores and uses default settings.
- Fixed an issue on Windows where app and window conditions never matched for applications whose main window has an owner window (e.g. older Delphi VCL applications). The window picker in the menu settings also stayed empty for these applications. Thanks to [@sap1110](https://github.com/sap1110) for the fix!
- Fixed the Open File action on Linux so that file paths containing characters like `$`, `"`, `'`, or a backtick are opened correctly instead of being interpreted by the shell. Thanks to [@ChandraChaan](https://github.com/ChandraChaan) for the fix!
- Fixed an issue where the Kando menu-window would appear in the wrong position on certain Linux compositors by constraining a macOS resize/move fix to macOS only. Thanks to [@CoreParadox](https://github.com/CoreParadox) for the fix!
- Fixed an issue on KDE Wayland where the remote-desktop permission dialog was shown on every login because the restore token returned by xdg-desktop-portal-kde was discarded. Thanks to [@rinaldosenofonte](https://github.com/rinaldosenofonte) for the fix!
- Fixed an issue on macOS where opening a menu with the [AeroSpace](https://github.com/nikitabobko/AeroSpace) window manager switched to the workspace the menu was first opened on. The menu window is now truly borderless, so AeroSpace no longer manages it. Thanks to [@HarinKhakhi](https://github.com/HarinKhakhi) for the fix!
- Fixed inconsistent Linux icon selection when user and system pixmaps share a name or an icon theme spans multiple directories. Thanks to [@pcbeingused33](https://github.com/pcbeingused33) for the fix!
- Fixed an issue where clicking outside the maximum selection radius executed the previously hovered item and left the menu open if the selection wedges were enabled. Thanks to [@inj-src](https://github.com/inj-src) for the fix!
- Fixed an issue where items which simulate a hotkey or a macro before the menu is closed could be executed twice in turbo mode and hover mode. Thanks to [@harshbhx](https://github.com/harshbhx) for the fix!
- Fixed an issue which would launch Chromium's gamepad polling thread even if gamepad input is disabled in Kando.
- Directly typed-in shortcuts and macros are now saved when the entry loses focus by pressing Tab or clicking another control. Thanks to [@HaseebUllahButt](https://github.com/HaseebUllahButt) for this fix!
- Fixed an issue on macOS where a menu could not be opened anymore after its shortcut field had been clicked in the settings if another menu used the same shortcut. Shortcuts which contain the same keys are now treated as equal, no matter how they are written.
- Fixed an issue where a shortcut which was changed while a menu was open did not work until Kando was restarted or the menus were changed again. Thanks to [@inj-src](https://github.com/inj-src) for the fix!
- Fixed an issue on Hyprland where the menu was not shown at the pointer position if a text scaling factor other than 1 was set. Thanks to [@Jvc0n](https://github.com/Jvc0n) for the fix!
- Fixed an issue on macOS where some menu-bar apps such as BetterDisplay or OneDrive were missing from the list of installed applications. Thanks to [@skanpaul](https://github.com/skanpaul) for the fix!
- Fixed an issue where menu conditions and the Focus Window action failed if an app name or window name started with a slash but was not a valid regular expression, for instance `/home/zel/downloads`. Such conditions are now matched as plain text. Thanks to [@RubberDuck-OpenSourceTeam](https://github.com/RubberDuck-OpenSourceTeam) for the fix!
- Fixed an issue on macOS where the settings window was sent behind the previous application when an automatically hidden menu bar was revealed. Kando now appears in the Dock while the settings window is open.
- Shortcuts that use PageDown now work on GNOME Wayland.

## [Kando 3.0.1](https://github.com/kando-menu/kando/releases/tag/v3.0.1)

**Release Date:** 2026-10-25

### :bug: Fixed

- Fixed an issue where a single invalid theme.json5 file prevented the menu and settings from loading. Thanks to [@hippi345](https://github.com/hippi345) for the fix!
- Fixed an issue on macOS where the app picker showed duplicate entries (e.g. "Siri") which multiplied with each search. Thanks to [@skanpaul](https://github.com/skanpaul) for the fix!
- Fixed an issue on macOS where it was possible to resize the menu window with the mouse. Thanks to [@rome-xi](https://github.com/rome-xi) for the fix!
- Fixed a regression on KDE Wayland 6.3 which would cause the shortcut settings of System Settings to open every time Kando was started. Thanks to [@Tailszefox](https://github.com/Tailszefox) for the fix!
- <kbd>CMD</kbd>+<kbd>A</kbd> can now be used to select text in input fields on macOS.
- Fixed an issue on KDE where the Flatpak version of Kando would not connect to the KWin integration plugin.
- Fixed several issues related the "Pointer fallback position" on wlroots-based compositors like Niri. Thanks to [@presianbg](https://github.com/presianbg) for the fix!
- Fixed a crash on wlroots-based Wayland compositors which send the foreign-toplevel `parent` event for every window. Thanks to [@wl-chuang](https://github.com/wl-chuang) for the fix!

## [Kando 3.0.0](https://github.com/kando-menu/kando/releases/tag/v3.0.0)

**Release Date:** 2026-09-23

<a href="https://www.youtube.com/watch?v=PhUnN2cx5sI">
<img align="right" width="400px" src="img/player24.jpg"></img>
</a>

**:collision: This major release contains many changes and new features and the configuration file format has changed significantly!** Kando will automatically convert your old configuration files to the new format when you start it for the first time after the update. However, you will not be able to switch back to an older version of Kando. If you want to do this at some point, make sure to [back up your configuration files properly](https://kando.menu/config-files/)!

### :tada: Added

- **A new backend for the COSMIC desktop!** Kando now works on [COSMIC](https://system76.com/cosmic) under Wayland. It requires the small [kando-cosmic-integration](https://github.com/sam-ludford/kando-cosmic-integration) D-Bus helper, which provides the pointer position, the focused window, key simulation and pointer warping, and keeps the menu window full-size. Global shortcuts are not available on COSMIC, so menus are opened via `kando --menu "Name"` bound to a COSMIC custom shortcut. On COSMIC, the example menu also demonstrates COSMIC-specific actions such as sending the focused window to a named workspace. Thanks to [@sam-ludford](https://github.com/sam-ludford) for contributing this backend!
- **Kando now supports Workflows!** Instead of fixed item types, we have now various _actions_ which can be combined in flexible ways. We only have two menu item types now: submenus and leaf items, called buttons. Buttons offer two workflows which can be filled with any number of actions:
  - The hover-workflow gets executed when you mouse-over the item. The default menu items do not use this, but you could put actions into this if you want.
  - The select-workflow gets triggered when you click the item. This usually contains two actions: first something like open-url, execute-command, or simulate-shortcut. And then: close-menu. You can reorder the actions to first close the menu and then execute the other action! Or decide not to close the menu at all...

  Submenu-items have three workflows right now:
  - The hover-workflow is the same as for buttons.
  - The open-workflow gets executed when you open the submenu. Per default, this will not contain any actions.
  - The center-click-workflow will be triggered when you click the center of the submenu when it's open. Per default, this will have one action: close-submenu. But you could replace this (or add) any other actions to the center!

  Also interesting is that each workflow has its own quick-select key. So usually, you would want to assign quick-select keys to the open-workflow of submenus and select-workflows of buttons. Yet you can also change the quick-select key of the workflow which gets triggered when you click the center of a submenu! Per default, this will be backspace (for closing the submenu).

- Added **a new menu theme** called "Purity". Thanks to [@Luctarie](https://github.com/Luctarie) for contributing this!
- The **General-Settings dialog has been redesigned**. All the options are still there, but they are now organized in categories which should make it easier to navigate through the settings.
- Kando now remembers the size, position, maximized state, and sidebar widths of the settings window. Thanks to [@Morax](https://github.com/fzlzjerry) for contributing this feature!
- Added support for **navigating through the menu using the arrow keys**. Highlight items with the arrow keys and press <kbd>Enter</kbd> to select them.
- Added an option to **hide the menu when it looses focus**. This is now enabled by default.
- It is now possible to **switch window focus during workflows execution**. This means that you can now add a focus-window action to your workflows which will switch the focus to a specific window. This opens up many new possibilities for workflows, for instance, copying things from app A to app B.
- Added a new action type which can be used to **send messages to websockets**. This allows you to control external applications or services that support websocket communication. Thanks to [@dvd233](https://github.com/dvd233) for contributing this feature!
- Menu **themes can now display a menu item's quick-select key**. Thanks to [@Linkazen](https://github.com/Linkazen) for contributing this feature! Also thanks to [@Luctarie](https://github.com/Luctarie) for updating the default themes to support this feature.
- It's now **possible to show menus at custom fixed positions**. Before, it was only possible to show menus at the mouse position or at the center of the screen. Now, you can specify an arbitrary position on the screen where the menu should be shown. Thanks to [@Linkazen](https://github.com/Linkazen) for contributing this feature!
- Added an option to **trigger the center-click action of the menu on key release**. This is for advanced Turbo-Mode users who want to hide the menu if the shortcut key is released over the center of the menu.
- It is now possible to **delete menu items by dragging them back into the preview footer area**. Thanks to [@ik2m](https://github.com/ik2m) for looking into this!
- You can now **disable most animations of menu items**. Thanks to [@Yavuz-Kagan-Yadigar](https://github.com/Yavuz-Kagan-Yadigar) for contributing this feature!
- Added an option to **move the mouse pointer back to where it opened the menu** after making a selection. Thanks to [@cocojojo5213](https://github.com/cocojojo5213) for contributing this feature!
- Added support for **stylus input on KDE Wayland**. The menu will now open at the position of the pen tip when you use a drawing tablet!
- There are new CSS properties `--start-angle` and `--end-angle` for menu items. These represent the start and end angles of the item's wedge. Themes can use these for additional visual effects.
- There is now a new `--config-dir` command line option which allows you to specify a custom configuration directory. This is useful during development if you do not want to mess with your normal configuration files. Thanks to [@Linkazen](https://github.com/Linkazen) for contributing this feature!
- It's now possible to **open user-configured menus via the IPC interface**. This allows you to open one of your configured menus by its name. This is similar to the `--menu <menu name>` command-line option, but is faster as it does not require starting a new Kando instance. This is especially useful if you want to open menus from other applications or scripts.
- Added an option to re-open a menu if the same shortcut is pressed while the menu is already open. This is useful if the menu sometimes gets lost on multi-monitor setups.
- Added some warning signs in the settings dialog which indicate that a potentially dangerous setting is enabled. For instance, if you enable the keep-focus option, a warning sign will show that this disables all keyboard input.
- The dialog now also shows a warning if a sound theme failed to load. This can happen if the sound theme is not compatible with the current version of Kando.
- Many translation updates: **Thanks to all the contributors!**

### :wrench: Changed

- :collision: **On KDE Wayland, Kando now requires a [KWin plugin](https://github.com/kando-menu/kwin-integration) to be installed on your system** for full functionality. This plugin is similar to the extension used on GNOME. It enables the stylus support as well as the new focus-window action. Also, it makes the previously used (and very hacky) KWin script obsolete and thus fixes a rare but fatal crash which could bring down your entire desktop. For now, the plugin is only available for KWin 6+. If there are many requests for backporting it to KWin 5, we can look into it. Else, if you are still on KWin 5, you will have to use X11 for now. Thanks to [@Yavuz-Kagan-Yadigar](https://github.com/Yavuz-Kagan-Yadigar) for contributing to this!
- :collision: As part of the workflow changes, the IPC interface has changed significantly. If you are using the IPC interface, please check the [documentation](https://kando.menu/ipc-interface/) for the new specification.
- :collision: Also as a consequence of the workflow changes, the sound-theme configuration has changed. Sound themes have to be updated to the new format. Check the [documentation](https://kando.menu/sound-themes/) for more information.
- When exporting a single menu, the exported file now also contains the shortcut, tags, and conditions of the menu.
- Updated many of the icons of the Kando icon theme. These are used for the actions and for the example menu items which can be created from the preview footer area.
- Changed how shortcuts are displayed on macOS. They now follow the standard macOS convention for displaying keyboard shortcuts. Thanks to [@LitoMore](https://github.com/LitoMore) for contributing this change!
- Changed the position of the delete-menu-item and duplicate-menu-item buttons in the settings dialog. They are now shown next to selected menu items in the preview area.
- Changed the position of the menu context buttons (duplicate, export, delete). They are not shown in a Kando custom menu anymore.
- Changed what happens when you select a submenu in the menu preview in the settings: before, the submenu would open immediately. Now, it will be selected just as other menu items. To edit its content, you have to either double-click it or use the tiny edit button which appears when you select the submenu.
- Workflows are now executed on key-up instead of key-down. This improves the visual feedback of the menu as it's not instantly closed when you select a menu item. It also resolves some issues where actions were not reliably executed when a key was still held down.
- Changed the default fade-in and fade-out times of the menu. They are now 75ms and 100ms respectively. This makes the menu feel snappier and more responsive.
- If the system supports it, Kando menus will now be shown on all workspaces.
- Systems using the `zh-TW` locale will now fall back to `zh-Hant` before using English strings. Thanks to [@ClixTW](https://github.com/ClixTW) for this contribution!
- Updated many dependencies to their latest versions. This includes an update to Electron 43 which amongst other things brings rounded window corners on Linux! Feel free to report any issues you encounter!

### :bug: Fixed

- A bug which could prevent Kando from starting up on Linux when using a newer version of `xdg-desktop-portal` (error message: "An app id is required"). This new version of the portal now requires that the app has a desktop file with the correct application ID. When Kando is not installed, such a desktop file is not present, so the portal would refuse to connect and Kando would fail to start. In this case, Kando will now automatically create a hidden desktop file with the correct application ID in the user's applications directory.
- Selecting menu items with the numpad keys. They now work the same as the normal number keys. Thanks to [@username1419](https://github.com/username1419) for this fix!
- A bug which caused the center text to not be drawn properly if the quick-select key of the item was a character which has special meaning in regular expressions. Thanks to [@GZ0759](https://github.com/GZ0759) for this fix!
- An issue which caused several installed apps not to be found on macOS. Thanks to [@skanpaul](https://github.com/skanpaul) for this fix!
- An issue which caused several system icons not to be found on Linux.
- An issue which caused the menu window to be wrongly sized and positioned on KDE Wayland with some screen configurations.
- A regression on KDE Wayland 6.7.4 which would cause global shortcuts to not work after Kando was started.
- Getting icons from the "hicolor" system icon theme on some Linux systems.

### :fire: Removed

- Single-key turbo mode. This was not working reliably anyways as it relied on the key-repeat events which are only send by the OS after some delay. You can enable Hover mode instead which is more reliable and works very similar to the old single-key turbo mode.
- The preview button for menus. I think it's not super useful and there is not much space where it used to be.

## [Kando 2.3.1](https://github.com/kando-menu/kando/releases/tag/v2.3.1)

**Release Date:** 2026-06-04

### :wrench: Changed

- Kando will now refuse to load the settings files if it detects that they were created with a **newer major version** of Kando. This is to prevent issues which could arise when switching back to an older version of Kando. This has been added in preparation for the 3.0.0 release which will contain breaking changes.
- Kando will now also show a warning if it detects that the settings files were created with a **newer minor version** of Kando. This is to make users aware of potential compatibility issues when switching back to an older version of Kando. Yet it will still attempt to load the settings in this case as minor version updates should not contain breaking changes.

### :bug: Fixed

- A bug which caused the prebuilt binaries from GitHub to not launch on recent versions of KDE Plasma. The fix involved renaming the included desktop file from `kando.desktop` to `menu.kando.Kando.desktop` to match the application ID used by Kando. This only works for the Debian package and RPM package, the self-contained zip variant and the appimage will still not launch until you create a desktop file (like [this](https://github.com/kando-menu/kando/blob/main/packaging/appstream/menu.kando.Kando.desktop)) for them manually. See [#1367](https://github.com/kando-menu/kando/issues/1367) for more details.

## [Kando 2.3.0](https://github.com/kando-menu/kando/releases/tag/v2.3.0)

**Release Date:** 2026-04-18

<a href="https://www.youtube.com/watch?v=I5SCWVLgv3E">
<img align="right" width="400px" src="img/player23.jpg"></img>
</a>

Beware that this release adds some changes which **may break** some functionality for Hyprland and KDE users only.
They are marked with a **:collision:** emoji below.

### :tada: Added

- **Keyboard Navigation!** You can now navigate through the menu items using customizable keyboard shortcuts. For each menu item, you can set a key which can be used to select the item. This is especially powerful in combination with submenus: Open a menu and press a couple of keys quickly to navigate through the submenus and select the item you want!
- The possibility to include **color presets** in menu themes. The default themes all ship with a few presets now! It is even possible to make your own color presets and share them with the community! Thanks to [@Yar2000T](https://github.com/Yar2000T) and [@elfi-ox](https://github.com/elfi-ox) for this contribution!
- New buttons in the menu editor to preview the selected menu. This is especially helpful if you are opening menus not directly via keyboard shortcuts.
- The possibility to import and **export individual menus** via JSON files. Thanks to [@Yar2000T](https://github.com/Yar2000T) for this contribution!
- A **"Maximum Selection Radius"** setting. If this is set to a value greater than 0, clicks outside this radius will close the menu. This has been requested several times and should make it easier to use Kando on big screens. However keep in mind, that this will usually make your selections slower as you have to be more precise with your mouse movements.
- An **IPC API** which allows other applications to open custom menus or to listen for menu interactions! With this, you can write plugins for other applications which trigger Kando menus. For instance, you could write a plugin for your code editor which opens a Kando menu with actions related to the current file when you press a certain shortcut. Or you can use this API to add haptic feedback to Kando! Read more about this in the [documentation](https://kando.menu/ipc-interface/).
- The possibility to temporarily **disable all Kando shortcuts while simulating hotkeys** or executing macros. This is useful if you want to use a shortcut which is also used by Kando to trigger a menu. Surprisingly, this required a complete rewrite of how the binding of shortcuts works, so feel free to report any issues you encounter with shortcuts!
- An option to **disable achievement notifications**. This can be found in the general settings dialog.
- An option on Windows to **disable the workaround for the issue where getting the stylus position is not possible with Windows Ink enabled**. This workaround introduces a delay of up to 100ms before opening the menu, so if you don't use a stylus, you can disable it to make the menu open faster.
- Some wlroots-specific options to handle the case where no pointer position is available. There are some timeouts which can now be configured in the settings dialog. Thanks to [@make-42](https://github.com/make-42) for this contribution!
- Many translation updates: **Thanks to all the contributors!**

### :wrench: Changed

- **:collision: The Hyprland backend** now uses the `title` property of windows in addition to the `initialTitle` property. With this change, you can now make menus which only show up for windows with dynamic titles (e.g. a terminal showing the current directory in the title, or a browser showing the current page title). It considers the window's name now to be **_initialTitle_ - _title_**. If you used window-name conditions in your menus, you may have to update them to match the new window name format.
- **:collision: On KDE Wayland and Hyprland** the global-shortcuts portal now uses the correct application ID "menu.kando.Kando" even if running the non-flatpak version of Kando. As a consequence, you may need to update your global shortcut configurations. KDE will prompt you to update your shortcuts, on Hyprland you will have to replace any global bindings like ":example-menu" with "menu.kando.Kando:example-menu".
- **The GNOME Wayland backend** is now used if `XDG_CURRENT_DESKTOP` contains ":gnome" instead of checking for a hard-coded list of GNOME versions. This should make it more robust and compatible with more desktop environments which identify themselves as GNOME-compatible. Thanks to [@radmorecameron](https://github.com/radmorecameron) for this contribution!
- The icon-picker dialog will now remember the last selected icon theme if you closed it by accident. Before, it would always reset to the currently selected icon theme which could be quite annoying. Thanks to [@Haruto-works333](https://github.com/Haruto-works333) for this contribution!
- Upgraded many dependencies to their latest versions. This includes an upgrade to Electron 40 which uses Wayland natively now on Linux. Feel free to report any issues you encounter!
- Pinned all GitHub Actions to specific commit SHAs to increase the security of the build process. Thanks to [@pgoslatara](https://github.com/pgoslatara) for this contribution!

### :bug: Fixed

- A regression which caused the animation of menu items to be skipped when closing the menu.
- A regression which caused paste-text menu items to not work on Wayland.
- A bug which would make it impossible to open a menu until Kando was restarted after a menu got closed by the window manager (e.g. by pressing <kbd>Alt</kbd>+<kbd>F4</kbd>).
- An issue where the color pickers in the settings dialog would glitch out. Thanks to [@Haruto-works333](https://github.com/Haruto-works333) for this contribution!
- An issue which prevent the menu to open on Niri if no windows were open. Thanks to [@AurelienJt](https://github.com/AurelienJt) for this fix!
- An issue where Kando would not open a menu on Niri if no pointer device was connected. Thanks to [@make-42](https://github.com/make-42) for fixing this!
- An issue where Kando would open in the wrong spot in some multi-monitor setups on Niri. Thanks again to [@make-42](https://github.com/make-42) for this!

## [Kando 2.2.0](https://github.com/kando-menu/kando/releases/tag/v2.2.0)

**Release Date:** 2026-01-17

<a href="https://www.youtube.com/watch?v=hhgRq3wdSHA">
<img align="right" width="400px" src="img/player22.jpg"></img>
</a>

### :tada: Added

- **Achievements!** You can now unlock achievements by using Kando. There are achievements for using different features, for making selections with different input methods, and even some hidden achievements! You can view your achievements in the new Achievements dialog which can be opened from the settings dialog. Have fun unlocking them all! There is nothing to be earned except for fancy badges :smile:.
- **Code signing for the Windows builds!** Thanks to [SignPath.io](https://signpath.io/) for providing the code signing infrastructure for this and to the [SignPath Foundation](https://signpath.org/) for providing a free code signing certificate!
- A **Portable Mode** which can be enabled by creating a `portableMode.json` file next to the Kando executable. This file can contain a `configDirectory` property which specifies where the `config.json` and `menus.json` files are stored. This allows you to run Kando from a USB stick or other portable storage devices with all your settings and menus. Read more in the [documentation](https://kando.menu/advanced-configuration/#portable-mode).
- Buttons to the general settings dialog to **backup and restore** the `config.json` and `menus.json` files. This makes it easier to backup your settings before making big changes or to restore them from a previous backup.
- A button in the icon-picker popover to **reload all icon themes** without restarting Kando.
- A setting to **enable or disable the drawing of selection wedges** in supported menu themes. This can be found in the theme-settings dialog. It is disabled by default as the selection wedges are quite resource-intensive to draw currently.
- The command line flag `--reload-icon-themes` which can be used to tell a running Kando instance to reload all icon themes.
- A new `--close-menu` command line flag which closes the currently opened menu. Thanks to [@yar2000T](https://github.com/yar2000T) for this contribution!
- A new `--trigger <shortcut>` command line flag which opens the menu assigned to the given shortcut or shortcut ID. It behaves as if the shortcut had been pressed, so all context conditions are checked. Also, if multiple menus are assigned to the same shortcut, the one with the most specific conditions will be opened. Furthermore, if a menu is already open, calling this command will be like pressing the shortcut again - so it will either close the menu or cycle through the matching menus depending on your settings.
- Many translation updates: **Thanks to all the contributors!**
- Add support for GNOME's classic mode.
- The possibility to change the label color of the "Rainbow Labels" theme.

### :wrench: Changed

- The behavior of the `--menu <menu name>` command line flag. Now, the menu conditions are checked before opening the menu. If multiple menus with the same name exist, the one with the most specific conditions will be opened. Furthermore, if a menu is already open, calling this command will be like pressing the shortcut again - so it will either close the menu or cycle through the matching menus depending on your settings.
- The macOS builds are now created on macOS 15 instead of macOS 13.
- Added `/System/Library/CoreServices` and `/System/Library/CoreServices/Applications` to the app and icon search paths on macOS. Thanks to [@LitoMore](https://github.com/LitoMore) for this!
- Updated many dependencies to their latest versions. Feel free to report any issues you encounter!

### :bug: Fixed

- An issue where a menu would not show up on Niri if the pointer was not in a client-drawable area. Thanks to [@make-42](https://github.com/make-42) for the fix!
- An issue where some button text would flow out of the button in the about dialog on certain languages.

## [Kando 2.1.2](https://github.com/kando-menu/kando/releases/tag/v2.1.2)

**Release Date:** 2025-12-02

### :bug: Fixed

- A regression which caused the window-name condition to not work properly on Windows.

## [Kando 2.1.1](https://github.com/kando-menu/kando/releases/tag/v2.1.1)

**Release Date:** 2025-11-28

### :bug: Fixed

- Compatibility with Windows Ink enabled tablet devices. Now the menu should open properly at the pen position.
- Menu positioning on macOS if stage manager is enabled.
- Some issues with simulated keyboard input on macOS. Some keys like the arrow keys should work more reliable now.
- An issue which caused the center text to not hide properly under certain circumstances.
- An issue which made menus not appear at the mouse pointer when cycling through menus with the same shortcut.
- An issue which made Kando not respond to shortcuts after pressing the right mouse button twice in fast succession on Windows.
- An issue which made changes made to commands in the run-command item type configuration not being saved properly when the settings dialog is closed with the input focus still in the command text field.
- Discovery of installed applications and icons when running on Linux inside a Flatpak container.
- A crash on Linux when an installed application had no `Name` entry in its `.desktop` file. Thanks to [@netizen-ais](https://github.com/netizen-ais) for the fix!
- Opening files and directories on Linux via an open-file action when their path contained spaces.
- Mouse warping to the center of the menu on some Linux systems.
- Thanks to a fix in the [GNOME Shell integration extension](https://github.com/kando-menu/gnome-shell-integration), menus now open again at the pen position on GNOME 49.1 and later when using a stylus.

## [Kando 2.1.0](https://github.com/kando-menu/kando/releases/tag/v2.1.0)

**Release Date:** 2025-10-19

<a href="https://www.youtube.com/watch?v=wNNS7vrur3M">
<img align="right" width="400px" src="img/player21.jpg"></img>
</a>

### :tada: Added

- **An application picker for the run-command item type!** This allows you to select an application from apps installed on your system. It will automatically fill in the command to run the application, the name, and the icon.
- **Drag-and-Drop item creation!** You can now drag and drop things from your desktop or file manager into the menu editor to create new menu items. This works for:
  - Applications
  - Executables
  - Other files and directories
  - URLs
- **A System-Icons theme for Linux!** This allows you to use the system icons of your desktop environment as icons for menu items. They will change when you switch your icon theme! This is still somewhat experimental, but it should work on most desktop environments. Feel free to test it and report any issues you encounter!
- **A System-Icons theme for Windows and macOS!** On these operating systems, the theme contains the icons of apps installed on your system. This is also a bit experimental, please report any issues you encounter!
- **Visualization of the selection wedges!** Menu themes can now draw the circle segments belonging to the menu items as well as separator lines between them. The Neon Lights theme and the Default theme have been updated to use this feature.
- **Circle wrapping for the center text!** The center text is now wrapped in a circle instead of a rectangle. This makes it look better and allows longer texts to be displayed without clipping.
- **Automatic font-size reduction for the center text!** If the center text is too long to fit into the circle, it will now be automatically reduced in size so it fits.
- **Backup of the settings on version upgrades!** If you upgrade Kando to a new version, the old application settings and menu configurations will be automatically saved to a backup file. This allows you to restore them if something goes wrong during the upgrade. The backup files are stored in a `backup` directory next to the `config.json` and `menus.json` files.
- A few Kando logo variants in the built-in Kando icon theme.
- Caching of the icon themes to speed up the loading of the menu editor.
- Many translation updates: **Thanks to all the contributors!**

### :wrench: Changed

- The verification of the settings files. `config.json` and `menus.json` are now properly verified against a schema. Before, no type checks where performed which could lead to issues. Now, if they are not valid, Kando will refuse to start and print an error message. This is a first step towards importing, exporting, and sharing menu files with the community. I hope that your settings files are all valid, but if you encounter any issues, please report them!
- The icon in the top left corner of the settings dialog. It is now a colorful Kando icon instead of a gray one.
- Improved the readability of the source code by using `type` and `interface` in a more consistent manner. Thanks to [@LitoMore](https://github.com/LitoMore) for working on this!
- Improved the consistency of the source code by using more ESLint rules. Thanks to [@LitoMore](https://github.com/LitoMore) for this as well!
- Updated many other dependencies to their latest versions. Feel free to report any issues you encounter!

### :bug: Fixed

- Rendering of SVG icons which contain CSS styles. If multiple SVG icons with the same CSS classes were used in the same menu, the styles clashed resulting in wrong colors.
- Kando will not look for `systemd-run` on Windows and macOS anymore which removes a warning printed during startup.
- A bug which prevented the settings to be shown when a second instance of Kando was started on macOS.
- Added an option to turn off hardware acceleration to fix a bug that sometimes caused the window to lose its transparency (seen only with NVIDIA GPUs). Thanks to [@yar2000T](https://github.com/yar2000T) for this contribution!
- The varying width of the sidebar in the theme-selection dialog. The sidebar does not change width anymore when switching between the different themes with many accent colors. Thanks to [@kmqwerty](https://github.com/kmqwerty) for this contribution!
- Unresponsive Dev-Tools on Windows. The Dev-Tools now open in a separate window instead of being initially docked. You either have to manually dock the Dev-Tools or move them to another screen. Else the menu will block the input.
- Custom fonts in the settings dialog and in the menu. If you used a custom font in your system, this was not respected everywhere in Kando. Now, all widgets should use your custom font. Some menu themes may override this, but the default themes should all use the system font.
- An issue which caused menu items in the menu editor to be selected when the user clicked somewhere and then dragged the mouse over the item.  Thanks to [@AluctuatioAetern](https://github.com/AluctuatioAetern) for this contribution!
- A bug which made it impossible to change the path of an open-file item manually.
- A bug which made it possible to select items with key-up events even if turbo-mode was disabled.
- A bug which caused Kando to freeze when attempting to open a directory via a menu item on some Linux systems.

## [Kando 2.0.0](https://github.com/kando-menu/kando/releases/tag/v2.0.0)

**Release Date:** 2025-07-16

<a href="https://www.youtube.com/watch?v=ESf0D3hQE9g">
<img align="right" width="400px" src="img/player20.jpg"></img>
</a>

Beware that this major release adds some **[BREAKING]** changes.
They are marked with a **:collision:** emoji below.

### :tada: Added

- **A completely rewritten settings dialog!** The settings dialog is now a separate window and has a new design. This significantly improves the user experience and adds several new possibilities:
  - **A new introduction dialog:** This is shown the first time you open the settings dialog. It provides a quick overview of how to use Kando.
  - **A general-settings dialog:** This exposes all the settings which were previously only available in the `config.json` file.
  - **Support for undo/redo:** You can now undo and redo changes in the menu editor. This is done using the <kbd>Ctrl</kbd>+<kbd>Z</kbd> and <kbd>Ctrl</kbd>+<kbd>Y</kbd> shortcuts or with the corresponding buttons in the toolbar.
  - **Menu Collections:** You can now assign tags to your menus and group them by tags. This allows you to organize your menus in a structured way.
  - **Menus search:** You can now filter your menus by name!
  - **Reordering menus:** You can now reorder your menus by dragging and dropping them in the settings dialog.
  - **Direct drag-and-drop of menu items to other menus:** You can now drag and drop menu items from one menu to another in the settings dialog.
  - **New default icons for the menu-item types:** All menu-item types now have some custom-made icons.
  - **A file picker for the open-file item type:** This allows you to select files and directories using a file picker instead of typing the path manually.
  - **Support for dark and light mode in the settings dialog:** The settings dialog now adapts to your system's color mode.
- **An option to choose what happens if the same shortcut is pressed while a menu is open!** You can now choose...
  - ...to do nothing. This is the default behavior.
  - ...to close the menu again. This has been requested many times!
  - ...to cycle through the menus which are assigned to the shortcut and would be matching to the current context. This is useful if you have multiple menus assigned to the same shortcut and want to switch between them quickly! There are two variants here: In one variant, Kando will remember the last menu which was opened and show this again when the shortcut is pressed later. In the other variant, Kando will always show the first menu which matches the shortcut.

  Thanks to [@jonthemonke](https://github.com/jonthemonke) for contributing to this feature!
- **Support for deep links!** You can now use the `kando://` protocol to open Kando menus from other applications. This supports all command line parameters. For instance, `kando://menu?name=<menu-name>` will open the menu with the given name. Or `kando://settings` will open the settings dialog. On Linux, this only works if Kando has been properly installed with a `.desktop` file. Thanks to [@LitoMore](https://github.com/LitoMore) for this contribution!
- **An option to keep the active application focused!** If enabled, the menu will not receive keyboard input focus when opened. This disables Turbo Mode, but it may be useful if you require that other applications remain focused while the menu is open. This is somewhat experimental - please report any issues you encounter! You can enable this in the settings dialog under "Menu Behavior".
- **Experimental support arm64 on Windows!** There is now an experimental arm64 build for Windows. Please test it and report any issues you encounter!
- **A new menu item type: Open Settings!** This allows you to open the Kando settings directly from a menu item. Thanks to [@jonthemonke](https://github.com/jonthemonke) for this contribution!
- **A hotkey for opening the settings dialog** when a menu is open. On macOS, this is <kbd>Command</kbd>+<kbd>,</kbd>. On Windows and Linux, it is <kbd>Ctrl</kbd>+<kbd>,</kbd>. Thanks to [@jonthemonke](https://github.com/jonthemonke) for this contribution!
- **A default sound theme!** You can enable it in the general settings.
- **Support for the `"currentColor"` SVG attribute!** If an SVG icon of your icon theme uses the `currentColor` attribute for an element, it will be recolored by the menu theme and use the same color as the built-in icons. Read more in the [documentation](https://kando.menu/icon-themes/#make-icon-colors-adaptive).
- **Support for the global-shortcuts portal on KDE Wayland!** This means that when you edit the shortcut ID of one of your menus, a dialog will pop up asking you to select a shortcut. This will make it easier to set up shortcuts for your menus on KDE Wayland.
- **Support for multiple pointing devices on GNOME Wayland!** Thanks to a change in the [GNOME Shell integration extension](https://github.com/kando-menu/gnome-shell-integration), Kando now supports multiple pointing devices on GNOME Wayland. This means that the menu will now open at the position of the last used pointing device. This is useful if you are using a stylus in addition to a mouse or touchpad. Thanks to [@hhhhhhh2019](https://github.com/hhhhhhh2019) for the contribution!
- **The possibility to run commands in a clean environment on Linux** systems which have `systemd-run` installed. On these systems, you will see a new checkbox in the command item type configuration. Checking this box may fix some issues with applications which do not work properly when launched from Kando.
- **The possibility to disable launching a command in detached mode.** Detached mode had been introduced in 1.6.0 but there seem to be some applications which do not work properly when launched in detached mode. You can disable this with a checkbox in the configuration of the run-command item type.
- **A new backend for Niri on Linux!** With this, Kando now also works on [Niri](https://github.com/YaLTeR/niri), a Wayland compositor which is based on Smithay but supports wlroots protocols such as the ones used for the backend's implementation. Thanks to [@make-42](https://github.com/make-42) for contributing this backend!
- A setting (`enableGamepad`) to enable or disable the gamepad input. Thanks to [@jonthemonke](https://github.com/jonthemonke) for this contribution!
- Some hints that the Base64 icon theme also supports web icons via `https://` or local icons via the `file://` protocol. You can use this icon type to embed local images or images from the internet! Thanks to [@LitoMore](https://github.com/LitoMore) for pointing this out.
- The directories `menu-themes`, `icon-themes`, and `sound-themes` are now created on startup if they do not exist yet. This will make it easier to understand where to put your custom themes. Thanks to [@yar2000T](https://github.com/yar2000T) for contributing this feature!

#### :fire: Removed

- **:collision: [BREAKING]** As part of the settings redesign, the menu templates got removed. All template _menus_ will be converted to normal menus with a `template` tag applied. **All template _menu items_ will be lost!**
- The possibility to change the menu scale using the <kbd>Ctrl</kbd>-<kbd>Plus</kbd> and <kbd>Ctrl</kbd>-<kbd>Minus</kbd> shortcuts. Instead, you can now change the menu scale in the settings dialog. This was done as a workaround for [#858](https://github.com/kando-menu/kando/issues/858).

#### :wrench: Changed

- **:collision: [BREAKING]** The window which contains the menu is now called "Kando Menu" instead of "Kando". The settings window is called "Kando Settings". So if you used any scripts to identify the windows, you will have to update them.
- **:collision: [BREAKING]** The `warpMouse` property is now a global option and cannot be set per menu anymore. It also does not only affect the Centered Mode anymore, but disables any mouse warping, even close to the screen's edge. Mouse warping is enabled by default.
- **:collision: [BREAKING]** On Hyprland, Kando now uses the global-shortcuts desktop portal instead of Hyprland's custom Wayland protocol. It should work basically the same, but your keybinds will look different. How exactly they look depends on the way you installed Kando. Use `hyprctl globalshortcuts` to list the currently registered keybinds when Kando is running.
- The Linux builds on GitHub Actions now use Ubuntu 24.04 instead of 22.04.
- The lazy initialization introduced in 1.8.0 has been made an option which is disabled by default. This means that the menu will be initialized when Kando is started. This should make the first menu open fast again.
- Slightly reduced the icon size of the default, rainbow labels, and clean circle themes to reduce the amount of icon clipping.
- When the settings dialog should be shown but is minimized, Kando will now restore the settings dialog so that it is visible again.

#### :bug: Fixed

- The glow effect of the Neon Lights theme for custom icons. Custom icons loaded from files are now handled the same as the built-in font icons.
- An issue where menu conditions would not work properly if a menu was already open when another menu was opened.
- An issue where some icons could not be searched for.
- An issue which caused the tray icon to be invisible on some Linux desktop environments when using the Flatpak version of Kando.
- Sound support in the Flatpak version of Kando.
- Gamepad input on Linux when using [input-gamepad](https://github.com/sezanzeb/input-remapper).
- A bug which made it possible to sometimes open the settings dialog by pressing <kbd>Space</kbd> while the menu was open.
- A crash if no focused window existed when opening a menu on qTile.
- Reloading sound theme files which were changed on disk. Before, only changes to the `theme.json` file were reloaded when the sound theme was reloaded. Now, all sound files are reloaded as well.
- A bug which caused a crash when closing the menu with <kbd>Alt</kbd>+<kbd>F4</kbd> on Windows.
- An issue which would trigger Turbo Mode after pressing <kbd>Alt</kbd>+<kbd>F4</kbd> or <kbd>Command</kbd>+<kbd>W</kbd> to close the menu.

## [Kando 1.8.0](https://github.com/kando-menu/kando/releases/tag/v1.8.0)

**Release Date:** 2025-03-27

<a href="https://www.youtube.com/watch?v=cE8FOOfI7II">
<img align="right" width="400px" src="img/player19.jpg"></img>
</a>

#### :tada: Added

- **A new way of interaction: Hover Mode!** This is for power users only: It's like turbo mode, but you don't have to press any keys. Just move the mouse to the item you want to select and wait a fraction of a second. This is by far the fastest way to navigate through your menus, but it can also lead to accidental selections as there is no way to visually confirm the selection before it happens. You can enable this in the settings under "Menu Behavior". You can set `"menuOptions": {"hoverModeNeedsConfirmation": true}` in your `config.json` to tweak the hover mode so that it requires a final click to select an item. This is a bit slower, but it can prevent accidental selections.
- **A new item type: Open File!** Use this to open files or directories with the default application. You could do this with the Command or Open URI item types before, but this new item type is more intuitive. Also, the Open URI type had issues with non-ASCII characters in the file path, which should be fixed with this new item type.
- **A new item type: Redirect!** Use this to open a different menu when the item is selected. Thanks to [@yar2000T](https://github.com/yar2000T) for contributing this feature!
- **Experimental support arm64 on Linux!** There is now an experimental arm64 build for Linux. Please test it and report any issues you encounter!
- **Two new tray icon flavors!** There is now also a `'white'` and a `'black'` flavor. You can choose them in your `config.json` using the `trayIconFlavor` property. The default is still `'color'`. Thanks to [@kartik-raj7](https://github.com/kartik-raj7) for the contribution!
- **The possibility to temporarily disable all shortcuts** by using the tray icon context menu. Thanks to [@yar2000T](https://github.com/yar2000T) for contributing this feature!
- Support for version two of the remote desktop portal which allows restoring the session after the application has been restarted. This means the annoying dialog asking for permissions on KDE Wayland will hopefully only appear once from now on.
- Several translation updates: Thanks to all the contributors!
- Support for GNOME 48.
- Support for Node 23.

#### :wrench: Changed

- Menu items will now move to the mouse pointer on pointer-down events instead of pointer-up events. This makes the menu feel more responsive.
- The Windows installer now shows a custom gif animation instead of the default Squirrel animation.
- The Windows installer now uses the new Kando icon instead of the default Electron icon.
- On Windows, Kando will now also show a custom icon in the Control Panel > Programs and Features section. Before, the Electron icon was shown there.
- The appearance of the large variant of the Kando icon. The overall shape is now more similar to the medium variant. This is only used on Windows and macOS.
- The `--menu` command line flag will now produce an error message if the specified menu does not exist. Before, it would just open the first menu.
- The default menu menu on Windows does not use the `explorer` command anymore. This caused a notification to be shown that "the action could not be executed" even if it actually worked (see [#550](https://github.com/kando-menu/kando/issues/550)).

#### :bug: Fixed

- A bug which caused a black menu background on Linux when auto-starting Kando on login. The solution involves that the menu window is now initialized lazily. This means, that the first time a menu is opened, it may take a little longer to appear. But this should only happen once per session.
- Simulating <kbd>Numpad Subtract</kbd> on Windows.
- Selecting items with Turbo-Mode involving the <kbd>Meta</kbd> key on Linux. Thanks to [@gb2dev](https://github.com/gb2dev) for the fix!
- The appearance of the application icon on KDE. The SVG variant of the icon contained clipping paths which are not supported by KDE.
- A freeze on newer versions of Hyprland when trying to warp the mouse pointer or simulating a keystroke.
- On GNOME Wayland, the menu will now open more close to the pointer if a text-scaling factor other than one is used.
- Non-working shortcuts if you switch between Wayland and X11 sessions on GNOME. For this, the [GNOME Shell integration extension](https://github.com/kando-menu/gnome-shell-integration) now does deliberately nothing on X11.
- Wrong menu clamping to the monitor bounds if the menu had been scaled.

## [Kando 1.7.0](https://github.com/kando-menu/kando/releases/tag/v1.7.0)

**Release Date:** 2024-12-27

<a href="https://www.youtube.com/watch?v=t7S6Opf11Vs">
<img align="right" width="400px" src="img/player18.jpg"></img>
</a>

#### :tada: Added

- **A new Icon!** We have updated the 🌸 Kando icon. This is now used on the new website and in various places in the application. Read more about this change [here](https://ko-fi.com/post/A-New-Icon-for-Kando-X8X317HVLF). Thanks a lot to [@bingies24](https://github.com/bingies24) for contributing to this!
- **Flatpak Support!** Kando is now [available on Flathub](https://flathub.org/apps/menu.kando.Kando). This should make it easier to install Kando on Linux distributions which support Flatpak!
- The possiblity to **change or hide the tray icon** via the `config.json`. You can now specify a flavor using `trayIconFlavor: 'light' | 'dark' | 'color' | 'none'`. The light, dark, and color flavors are only available on Windows and Linux. On macOS, the color always depends on your system colors. The default is `'color'`.
- The possibility to silence the notification which is shown when a config file cannot be written by setting `"ignoreWriteProtectedConfigFiles": true` in the `config.json`. Thanks to [@mrhappy200](https://github.com/mrhappy200) for this!

#### :wrench: Changed

- What happens if you run a second instance of Kando without passing any command line arguments. Before, an error message was shown. Now, the existing instance of Kando will show the settings dialog instead. This makes it possible to use Kando without a tray icon.
- The app images for Linux now contain an SVG icon.
- Improved the vertical alignment of the text in the "Rainbow Labels" theme when using a zoom level other than 100%. Thanks to [@elfi-ox](https://github.com/elfi-ox) for finding this fix!
- The x86_64 macOS build is now created on macOS 13.

#### :bug: Fixed

- A crash if `menus.json` or `config.json` cannot be written. Kando will now show a notification instead. Also, a copy of the file will be saved to a temporary location. This should prevent any data loss. Thanks to [@mrhappy200](https://github.com/mrhappy200) for this!

## [Kando 1.6.0](https://github.com/kando-menu/kando/releases/tag/v1.6.0)

**Release Date:** 2024-12-01

<a href="https://www.youtube.com/watch?v=NiijnliUe_Y">
<img align="right" width="400px" src="img/player17.jpg"></img>
</a>

#### :tada: Added

- **A new Homepage!** All the documentation is now available at [kando.menu](https://kando.menu). This makes the documentation much more accessible and easier to navigate. It is also possible to search the documentation now and contributing is very easy!
- **Sound Themes!** You can now add sound effects to your menus. You can read more about this on the new homepage: https://kando.menu/create-sound-themes/. Thanks to [@yar2000T](https://github.com/yar2000T) for contributing to this feature!
- A [repository to share your sound themes](https://github.com/kando-menu/sound-themes)! For now, Kando does not ship with any sound themes, but you can download and share your sound themes there.
- A [repository to share your menu themes](https://github.com/kando-menu/menu-themes)! In the future, these will be browsable and installable from within Kando. For now, you can share your themes there by creating a pull request.
- A `centerTextWrapWidth` property to the menu-theme metadata. This allows to specify the width at which the text in the center item should wrap. The default is 90 pixels.
- The possibility to override the automatically detected system locale in the settings using the `locale` property. This can be useful if you want to use a different language than the system locale.

#### :wrench: Changed

- Kando will now refuse to start if the `config.json` file or the `menus.json` file is not valid JSON. Before it used to start with the default configuration which could have resulted in data loss.
- Kando now notices when it's running in a Flatpak container and adapts accordingly. For instance, commands are then executed with `flatpak-spawn`. This will make it possible to distribute Kando via Flathub in the future!
- The show-sidebar and show-editor buttons are now shown when hovered even if they are made invisible via the `config.json`.
- How processes are spawned by the command action. They are now detached from the parent process. This should prevent launched applications from being closed when Kando is closed.
- The checks for `XDG_CURRENT_DESKTOP` and `XDG_SESSION_TYPE` on Linux are now case-insensitive. This should make Kando work on systems where these variables are set in a different case for whatever reason.
- If `XDG_SESSION_TYPE` is set to `tty`, Kando will now try to use the X11 backend on Linux instead of refusing to start. In most cases, this should work. But there will be a warning in the console if the X11 backend is used in this case.
- Improved the length transition of the connector lines of the "Rainbow Labels" theme.
- Upgraded many dependencies. This could potentially introduce new bugs. Please report any issues you encounter!
- **Several translation updates:** Thanks to all the contributors!

#### :bug: Fixed

- A regression which allowed selecting items with the right mouse button in marking or turbo mode.
- A regression which made the command line arguments not work if Kando was not running yet.
- The RPM package now does not contain the debug information in `/usr/lib/.build-id` anymore. This should avoid any conflicts with other Electron-based applications.

## [Kando 1.5.1](https://github.com/kando-menu/kando/releases/tag/v1.5.1)

**Release Date:** 2024-11-03

#### :bug: Fixed

- A regression introduced in 1.5.0 which caused the first configured menu to be merged with the example menu.

## [Kando 1.5.0](https://github.com/kando-menu/kando/releases/tag/v1.5.0)

**Release Date:** 2024-11-03

<a href="https://www.youtube.com/watch?v=XVu_ea9gpCY">
<img align="right" width="400px" src="img/player16.jpg"></img>
</a>

#### :tada: Added

- **Gamepad support:** You can now navigate through the menu using a gamepad. The sticks are used to highlight items, and any button can be pressed to select a highlighted item. X closes the menu, and B selects the parent menu item. The button mapping can be configured in your `config.json` like this:
  ```json
  "menuOptions": {
    "gamepadBackButton": 1,
    "gamepadCloseButton": 2
  }
  ```
  See [here](https://w3c.github.io/gamepad/#remapping) for the mapping of the button indices.
- **Paste-Text Action:** You can now paste text into the currently focused window using the new "Paste Text" action. This uses your clipboard internally, so it can paste any text including special characters like emojis 🎊!
- **Support for base64 icons:** This allows you to directly embed base64 encoded images. This will be especially helpful for menus which are dynamically generated via some sort of API in the future. Use `"base64"` as the icon theme and provide the base64 encoded image as the `"icon"`. This will be a string starting with something like `"data:image/svg+xml;base64, ..."`. This even supports animated gifs!
- **Version information in the sidebar:** The sidebar now shows some version information in the development tab. This includes the version of Kando, the version of Electron, and the currently used backend.
- An option to the menu editor which **allows warping the mouse pointer to the center of the menu** when the menu is opened in centered mode. This allows to directly engage in turbo mode even if the menu is shown at the center of the screen.
- **An experimental Fixed-Stroke-Length Mode:** If you set `"menuOptions": {"fixedStrokeLength": <number of pixels>}` to a value greater than 0, Marking Mode and Turbo will be disabled. Instead, submenus will be opened when the mouse is moved the given distance from the center of the menu.
- **Adjustable fade-in and fade-out duration of the menu:** For now, it is only possible to change this via the `"menuOptions": {"fadeInDuration": 150}` and `"menuOptions": {"fadeOutDuration": 250}` properties in the `config.json` file. In the future, this will be exposed in the settings UI.
- **Possibility to hide sidebar and editor buttons:** You can now add
  ```json
  "editorOptions": {
    "showSidebarButtonVisible": false,
    "showEditorButtonVisible": false
  }
  ```
  to your `config.json` to hide the show-sidebar and the show-editor buttons respectively. They will still be clickable, so you can still use them if you aim carefully.
- **Possibility to disable Marking Mode and Turbo Mode altogether:** This can be useful if you never use these features and want to avoid accidental selections. For now, this can be done via the `"menuOptions": {"enableMarkingMode": true}` and `"menuOptions": {"enableTurboMode": true}` in your `config.json`. In the future, this will be exposed in the settings UI.
- **New options to select parent with mouse and keyboard:** Your mouse's navigate-back button as well as <kbd>Backspace</kbd> will now select the parent menu. Also, if you set `"menuOptions": {"rmbSelectsParent": true}`, your right mouse button will now select the parent menu instead of closing the menu.
- **More configurable properties:** Some variables which were constants before are now configurable via the `config.json`. See the [corresponding documentation](https://kando.menu/config-files/) for details.
- **Icon themes are now also loaded from the installation directory:** This can be interesting if you are packaging icon themes using a package manager. However, as an end user, you should not put your icon themes there, as they might be overwritten during an update. The directory is `resources/app/.webpack/renderer/assets/icon-themes/`.
- **Several  translation updates:** Thanks to all the contributors!

#### :wrench: Changed

- The default fade-out animation is now faster. This should make the menu feel more responsive especially for actions which are executed only after the menu is fully hidden.
- Completely refactored how mouse, touch, and keyboard events are handled. This should make the code more maintainable and easier to extend in the future. However, this can also introduce new bugs. Please report any issues you encounter!
- The hotkeys for zooming the menu are now <kbd>Ctrl</kbd>+<kbd>+</kbd>, <kbd>Ctrl</kbd>+<kbd>-</kbd>, and <kbd>Ctrl</kbd>+<kbd>0</kbd>.
- Menu themes are now also loaded from symbolic-link subdirectories in the `menu-themes` directories.
- Icon themes are now also loaded from symbolic-link subdirectories in the `icon-themes` directories. Kando will load the icons from the linked directory.
- The "Command" actions will now be executed using the user's home directory as the working directory. Before Kando's installation directory was used.
- Many dependencies have been updated. This includes Electron, which is now at version 31. This should bring some performance improvements and bug fixes, but can also introduce new issues. Please report any problems you encounter!

#### :bug: Fixed

- On Cinnamon, the menu is now drawn properly on top of fullscreen windows. Thanks to [@LucaBoschetto](https://github.com/LucaBoschetto) for the fix!
- A crash which happened when pressing <kbd>Ctrl</kbd>+<kbd>W</kbd> while the menu was open.

## [Kando 1.4.0](https://github.com/kando-menu/kando/releases/tag/v1.4.0)

**Release Date:** 2024-09-15

<a href="https://www.youtube.com/watch?v=WgqLcIo91p0">
<img align="right" width="400px" src="img/player15.jpg"></img>
</a>

#### :tada: Added

- **Translations!** It is now possible to translate Kando into different languages. Translations are managed via [Weblate](https://hosted.weblate.org/engage/kando/). To get started, simply visit this webpage and translate the strings into your own language. The changes will be included automatically in the next release of Kando! This version already includes complete translations for seven languages:
  - German
  - Chinese
  - French
  - Italian
  - Korean
  - Portuguese
  - Ukrainian

  Some other languages are already in progress. Feel free to contribute!
- It is now possible to use `{{app_name}}`, `{{window_name}}`, `{{pointer_x}}`, and `{{pointer_y}}` as part of the URI in the URI action. These placeholders will be replaced with the name of the focused application, focused window, and the pointer position when the menu was opened. Thanks to [@AliElamir](https://github.com/AliElamir) for the contribution!

#### :wrench: Changed

- Some of the default links in the example menus. It contains now some links to Kando on social media and to the Kando Discord server.

#### :bug: Fixed

- A bug which made it possible to select menu items using number keys while the menu editor was open.

## [Kando 1.3.0](https://github.com/kando-menu/kando/releases/tag/v1.3.0)

**Release Date:** 2024-08-26

<a href="https://www.youtube.com/watch?v=GVbnLsMnTYQ">
<img align="right" width="400px" src="img/player14.jpg"></img>
</a>

#### :tada: Added

- **Menu Themes!** You can now change the appearance of your menus by selecting a theme in the menu editor. There is [a guide available](https://kando.menu/create-menu-themes/) which explains how to create your own themes! In the future, we will have a theme store where you can share your themes with others. For now, you can share your themes in the [Kando Discord server](https://discord.gg/hZwbVSDkhy).
  - There are currently four initial themes available: "Default", "Clean Circle", "Neon Lights", and "Rainbow Labels". The two latter themes are somewhat experimental and may change in the future. If you create a cool theme, we can consider adding it to the default themes!
  - For each theme you can specify some colors, like the background color or the text color.
  - Kando is aware of system color mode (light or dark) and you can select different colors and / or themes for each mode.
- **Initial Keyboard Based Menu Navigation!** Thanks to [@Frenzie](https://github.com/Frenzie), it is now possible to select menu items using keyboard shortcuts. This a somewhat "hidden feature" as the individual shortcuts are not displayed anywhere. It works like this: The topmost item can be activated using <kbd>1</kbd>, the next clockwise item with <kbd>2</kbd>, and so on. With <kbd>0</kbd> you can go back to the parent menu or close the menu if you are in the root menu. In the future, the shortcuts may become configurable.
- **Automatic Menu Radius Adjustment:** The radius of the menu is now automatically adjusted based on the number of items in the menu. This is a feature which comes with the new theme engine. Each of the default themes uses this feature to make the menus look good even with many items.
- **Fast-Switching Menus:** It is now possible to open a menu when another menu is already open. In this case, the old menu will be replaced by the new one. This is useful if you hit the wrong shortcut by accident.

#### :wrench: Changed

- The text in the center item is now updated asynchronously. This may reduce occasional frame drops as the update causes a forced reflow of the menu layout.
- Improved the gesture detection algorithm slightly. Mouse gestures should be recognized more reliably especially with very quick movements.
- The menu is now hidden when the right mouse button is pressed (instead of when it is released). This makes closing the menu more responsive.
- The default Windows menu now uses `start %USERPROFILE%` instead of `explorer %USERPROFILE%` to avoid a notification due to wrong exit codes of `explorer`.
- The "Debugging" tab in the sidebar is now called "Development".
- The icons in the icon picker are not cropped to a circle anymore. This is not useful anymore since the menu themes can decide not to use circular icons.
- The Cantarell font which was used in several places in the menu editor has been replaced with Noto Sans. Also, some places which used the Neucha font now use Noto Sans as well. This should make some labels easier to read.

#### :fire: Removed

- The breadcrumbs showing the path to the currently edited menu in the menu editor. This was not very useful and looked out of place.

#### :bug: Fixed

- A bug which caused Kando to crash when opening a menu on Linux/X11 where `XResourceManagerString` returns `NULL`.
- A bug which prevented some Electron-based applications to start properly when launched from Kando on Linux. See [#552](https://github.com/kando-menu/kando/issues/552) for details.
- A bug which allowed selecting items with the right mouse button in marking or turbo mode.
- A bug which allowed locked items to be dragged to the trash or templates tab in the menu editor.

## [Kando 1.2.0](https://github.com/kando-menu/kando/releases/tag/v1.2.0)

**Release Date:** 2024-07-19

<a href="https://www.youtube.com/watch?v=-CShPfR3JvE">
<img align="right" width="400px" src="img/player13.jpg"></img>
</a>

#### :tada: Added

- **Custom Icon Themes:** You can now use your own icons in Kando! Read the [corresponding documentation](https://kando.menu/icon-themes/) to learn how it is done.
- **Icon-Name Tooltips in the Icon Picker:** When hovering over an icon in the icon picker, the name of the icon is now shown as a tooltip. This should make it easier to find an icon again. Thanks to [@pushkardev123](https://github.com/pushkardev123) for this contribution!
- **Copy Items:** If <kbd>Ctrl</kbd> or <kbd>Command</kbd> is pressed while dragging a menu or menu item in the editor, the item will be duplicated instead of moved. Due to an [issue in electron](https://github.com/electron/electron/issues/8730), the cursor graphic does not change when dragging or copying items on macOS. The operation is still performed correctly, though.
- **Menu Templates:** The stash tab is now called "Templates". In addition to menu items, you can now also store entire menus in there. Move them back to the menus tab or the preview to create unlimited copies of the same menu, submenu, or menu item!
- **Menu Scaling:** The menu now behaves properly when scaled via <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>+</kbd>, <kbd>Ctrl</kbd>+<kbd>-</kbd>, and <kbd>Ctrl</kbd>+<kbd>0</kbd>. The scale factor is saved to and loaded from `config.json`. It's still a somewhat hidden feature, but once we have a general settings UI, this can be exposed via slider in the UI.
- **Anchored Mode:** In addition to the existing "Centered Mode", there is now an "Anchored Mode". In this mode, submenus are opened at the position of the parent item. With this, the menu will always stay at the same position on the screen. With this mode, gesture selections are not possible, but it seems that some users prefer this behavior.
- **New-Version Notification:** When a new version of Kando is available, a notification will be shown. It works the following way: When you open a menu, Kando will check GitHub for a new release. If a new version is found, a notification will be shown and no further tests are made for this session. If no new version is found or the connection failed, Kando will try again when a menu is opened next time, but not earlier than an hour later. There is also a new `enableVersionCheck` in the application settings which can be used to disable this feature.
- **Info-Placeholders for the Command Menu Items:** You can now use `{{app_name}}`, `{{window_name}}`, `{{pointer_x}}`, and `{{pointer_y}}` in your commands. These placeholders will be replaced with the name of the focused application, focused window, and the pointer position when the menu was opened.
- **AppImages for Linux:** Kando is now also available as an [AppImage](https://appimage.org/) from the [releases page](https://github.com/kando-menu/kando/releases). This should make it easier to use Kando on Linux distributions which do not have a package manager that supports Kando yet. Thanks to [@Samueru-sama](https://github.com/Samueru-sama) and [@ivan-hc](https://github.com/ivan-hc) for their contributions!

#### :wrench: Changed

- The "Execute Delayed" property of hotkey and macro items is now called "Execute After Closing the Menu". This should make it clearer what this property does.
- The "Execute After Closing the Menu" property is now enabled by default for hotkey and macro items. This should make it easier to use these items in a way that is expected by most users.
- Command items now have an "Execute After Closing the Menu" property as well. This allows to execute a command after closing the menu. This is useful if the command should be executed in the context of the currently focused window.
- "Open at Pointer" has been renamed to "Centered Mode" (and the condition has been inverted).
- The "Centered Mode" and "Anchored Mode" are now grouped in a "Menu Behavior" sub section in the menu editor.
- The menu items in the editor's preview use now a pointer cursor when hovered. This should make it clearer that the items are interactive.
- Newly added items in the editor's preview are now selected by default.
- The minimum distance your pointer has to travel to trigger a selection in marking mode has been reduced from 200 to 150 pixels. This makes it possible to draw gestures at a smaller scale.
- When the user clicks on an external link in the editor, Kando's window will now fade out properly and the settings will be saved before the external link is opened.
- The menu-condition picker now has a header which shortly explains why you would want to use menu conditions.
- On macOS, if the user tries to pick the focused window in the menu condition editor but Kando does not have the necessary permission, the window-title entry will show that the Screen Recording permission is required.

#### :bug: Fixed

- A bug where the properties of a menu item were still shown in the editor after the item was deleted.
- A bug where menu items would be selected when pressing <kbd>Esc</kbd> (or nay other key) while dragging an item.
- A bug which caused empty error messages to be shown when executing an action failed.
- A bug which caused Kando to switch virtual desktops on macOS under certain circumstances. Thanks to [@ognistik](https://github.com/ognistik) for the fix!
- A crash on macOS when opening a menu while a window was focused which did not have an associated bundle identifier.
- Simulating the <kbd>Tab</kbd> key on macOS. Thanks to [@NeighNeighNeigh](https://github.com/NeighNeighNeigh) for the fix!
- Simulating the <kbd>A</kbd> key on macOS.
- Restoring input focus after closing the menu on macOS 11 by downgrading Electron to version 29. This is a temporary fix until the issue is resolved in a newer version of Electron.

## [Kando 1.1.0](https://github.com/kando-menu/kando/releases/tag/v1.1.0)


<a href="https://www.youtube.com/watch?v=1TCpDkwqwxc">
<img align="right" width="400px" src="img/player11.jpg"></img>
</a>

**Release Date:** 2024-06-20

#### :tada: Added

- **Menu Conditions!** It is now possible to show menus only under certain circumstances. For instance, you can show a menu only if a specific application is focused or if the mouse is in a specific region of the screen. Thanks a ton to [@ClearStaff](https://github.com/ClearStaff) for many contributions to this feature!
- New menu item type: **Keyboard Macros**! You can now record and playback keyboard macros in Kando. This is very useful if you want to automate repetitive tasks! The new item type is much more flexible than the simple hotkey-simulation action. It allows for an arbitrary number of key presses and releases and also supports delays between the key events.
- **Single-Key Turbo Mode**: Now _any_ key is a Turbo-Mode modifier. Before only if <kbd>Alt</kbd>, <kbd>Ctrl</kbd>, <kbd>Shift</kbd>, and <kbd>Meta</kbd> were held down, you could browse through the menu in "Turbo-Mode". Now this is possible with any key. This makes it possible to easily use Turbo-Mode even if a menu is bound to a single key without a modifier.

#### :wrench: Changed

- On macOS, the application settings are now stored in `~/Library/Application Support/kando/` (with a lowercase `kando`). This is more consistent with the other platforms and macOS seems to handle this in a case-insensitive way, so the settings should be preserved when upgrading from an older version.
- When a menu is opened in screen-center mode, turbo-mode is now disabled initially. This is to prevent accidental navigation when the menu is opened and a key is still pressed. Once all keyboard keys are released, turbo-mode can be activated by pressing and holding any key.
- Updated from Electron 28 to Electron 30. This should bring some performance improvements. However, there's also a regression on X11 Linux where getting the mouse position before opening the menu is not reliable anymore. Therefore, a custom implementation is used on X11 Linux now. Report any issues you encounter, especially on fractional scaling setups!
- The description line of hotkey items in the stash or in the trash now shows the hotkey in a shorter format. For instance, "ControlLeft+AltLeft+ArrowRight" is now shown as "Ctrl + Alt + ArrowRight".
- An [ESLint rule](https://typescript-eslint.io/rules/naming-convention/) which enforces naming conventions is used now. This should make the code more consistent, easier to read, and easier to contribute to.
- Another [ESLint rule](https://eslint.org/docs/latest/rules/curly) which enforces the use of curly braces for all control statements is used now. This should make the code more consistent and less error-prone.

#### :bug: Fixed

- A bug where the menu would not open on the correct monitor on Windows if there was a monitor with a higher DPI scale to the right of a monitor with a lower DPI scale.
- Low-resolutions tray icons on macOS.
- A regression which caused a dock-icon on macOS to be shown for Kando.
- A bug which caused the icons of the "Simple Icons (Colored)" theme to be shown in the center menu item even if a child item was hovered. This made the item names unreadable.

## [Kando 1.0.0](https://github.com/kando-menu/kando/releases/tag/v1.0.0)

<a href="https://www.youtube.com/watch?v=vOE7EAlPUwE">
<img align="right" width="400px" src="img/player10.jpg"></img>
</a>

**Release Date:** 2024-06-07

#### :tada: Added

- Support for HiDPI screens. Kando will now properly warp the mouse pointer to the center of a menu item even if display scaling is enabled.
- Better example menus. When you launch Kando for the first time (or delete your `menus.json` file), you will now see a more useful example menu. This menu depends on the platform you are using. There are some hard-coded applications and keyboard shortcuts, but you can easily change them in the menu editor.
- Some initial usage documentation. You can read it [here](https://kando.menu/intro/).
- Some documentation about the [format of the shortcuts and hotkeys used in Kando](https://kando.menu/valid-keynames/).
- Issue templates. If you now [open a new issue](https://github.com/kando-menu/kando/issues/new/choose), you can choose from different templates.
- A [Code of Conduct](code-of-conduct.md). This is a set of rules which defines the behavior of contributors and users in the Kando community. It is important to read and understand this document before contributing to Kando.

#### :wrench: Changed

- **:collision: [BREAKING]** On Linux, all configuration files are now stored in `~/.config/kando/`. The directory now starts with **lowercase letter**! To migrate your configuration, simply move the `menus.json` file from the old location to the new one.
- Kando is now shown on all workspaces.
- The sidebar tab "Tutorial" has been renamed to "Introduction". There will be real tutorials in the future.
- The top-level menu item in the configuration file is now called `"root"` instead of `"nodes"`. This is more consistent with the source code. Your settings file will be automatically migrated when you start Kando.

#### :fire: Removed

- The console message which reported hover and selection events. This was only useful for debugging and is no longer needed.

#### :bug: Fixed

- A regression on Windows where the menu would not open on the correct monitor.
- Touch input in the menu editor. It is now possible to edit menus on touch devices. This involved a complete rewrite of the drag-and-drop code - please let me know if you encounter any issues!

## [Kando 0.9.0](https://github.com/kando-menu/kando/releases/tag/v0.9.0)

<a href="https://www.youtube.com/watch?v=_3KkDnfu_CE">
<img align="right" width="400px" src="img/player09.jpg"></img>
</a>

**Release Date:** 2024-05-24

#### :tada: Added

- The possibility to **change the shortcut of a menu** in the menu editor. There is now a text field in the properties area on the right-hand side which allows to either enter the shortcut directly or to press the key combination on the keyboard. This works on all platforms, except for KDE/Wayland and Hyprland, where direct binding of global shortcuts is not directly supported.
- **:collision: [BREAKING]** The possibility to change the global shortcut ID on platforms which do not support direct binding of global shortcuts. For instance, on KDE/Wayland or on Hyprland, Kando can not directly bind global shortcuts. On those platforms, the menu editor shows a text field instead of the shortcut picker. Here you can enter a unique ID for the shortcut and then use the global shortcut settings of the desktop environment to bind the shortcut ID to a key combination. **On these platforms, your existing global shortcuts will not work anymore**. You will have to rebind them using the new method!
- The possibility to **configure menu items** in the menu editor:
  - For the hotkey action, there is a hotkey-picker which allows recording a key combination.
  - For the command action, there is now a text field which allows to enter the command directly.
  - For the URI action, there is also a text field which allows to enter the URI directly.
- Tips for the menu editor. When you select a menu item, a more or less related **tip will be shown** in the properties area on the right-hand side.

#### :wrench: Changed

- If binding a global shortcut fails, Kando will now show a desktop notification with an error message. Before, Kando would refuse to start.
- It is now allowed to have **multiple menus with the same shortcut**. In this case, Kando will simply show the first menu with the given shortcut. In the future, there will be the possibility to select the menu based on the currently focused window.
- The `"shortcut"` property in the menu configuration is now optional. If no shortcut is given, the menu will not be accessible via a global shortcut. This is useful if you want to have a menu which is only accessible via the tray icon or via the command line.
- **:collision: [BREAKING]** The Simulate-Hotkey action now strictly uses DOM key codes. Before, it was possible to use key names like `"Control"`, `"Shift"`, or `"Alt"`. Now, you have to use the key codes like `"ControlLeft"`, `"ShiftLeft"`, or `"AltLeft"`. You can find a list of all valid codes [here](https://github.com/kando-menu/kando/blob/main/src/common/key-codes.ts#L70).
- Improved the code for creating the menu DOM tree. This improves the performance of opening menus with many items significantly (🚀 **about 5x faster**).
- Handlebars templates are now precompiled. This significantly improves the loading time of the menu editor (🚀 **about 2x faster**).
- Refactored some more editor-opening code to remove a forced reflow. This makes the editor open even faster (🚀 **another 1.5x**).
- Rename the "Open URL" action to "Open URI" in the menu editor.

#### :fire: Removed

- The Example Actions tab from the sidebar. As we are getting closer to a fully functional menu editor, this tab is no longer needed.
- The non-functional get-menus-online buttons from the menus tab. They will return in a later version when we have a way to actually get menus online.

#### :bug: Fixed

- A bug which occurred when opening a completely empty menu.
- The [GNOME Shell integration extension](https://github.com/kando-menu/gnome-shell-integration) now ensures that shortcuts are rebound when the extension is reloaded. This fixes an issue where shortcuts would not work after logging out and back in.

## [Kando 0.8.1](https://github.com/kando-menu/kando/releases/tag/v0.8.1)

**Release Date:** 2024-05-10

#### :tada: Added

- The possibility to change the open-menu-at-screen-center property via the menu editor.
- A link to the new [Kando Discord server](https://discord.gg/hZwbVSDkhy) to the README and to the sidebar in the menu editor.

#### :bug: Fixed

- An issue which prevented Kando from starting on Hyprland 0.40.0.

## [Kando 0.8.0](https://github.com/kando-menu/kando/releases/tag/v0.8.0)

<a href="https://www.youtube.com/watch?v=5WXzIvPXLuE">
<img align="right" width="400px" src="img/player08.jpg"></img>
</a>

**Release Date:** 2024-04-30

#### :tada: Added

- The possibility to change menu and menu item names! When a menu or menu item is selected, there is now a text field in the properties area on the right-hand side which allows to change the name.
- The possibility to change the icon of a menu or menu item! Next to the name field, there is now a button which opens an icon picker. This allows to select the icon theme and the icon itself. There is also a search field which allows searching for icons.
- A new icon theme: `"simple-icons-colored"`. This is a colored version of the [Simple Icons](https://simpleicons.org/) theme.
- A new item to the tray menu which allows to open the menu editor.
- A command line option to open the menu editor: `kando --settings`. If Kando is already running, the menu editor will be opened in the running instance.
- A desktop notification which is shown when you attempt to run a second instance of Kando.

#### :wrench: Changed

- When a menu item is added to the menu preview in the menu editor, it will now be automatically selected. The only exception are submenus which will not be opened automatically.
- The binaries for the GitHub release are now built on newer versions of the CI runners. The Windows binaries are now built on Windows Server 2022, the macOS binaries on macOS 12 & 14, and the Linux binaries on Ubuntu 22.04.

#### :bug: Fixed

- Simulating hotkeys involving digit keys such as <kbd>Ctrl</kbd>+<kbd>1</kbd>.
- The desktop notification which is shown when a menu-item action fails. It now shows the correct error message.
- A crash when deleting or stashing one of the empty prototype menu items.

## [Kando 0.7.1](https://github.com/kando-menu/kando/releases/tag/v0.7.1)

**Release Date:** 2024-04-22

#### :bug: Fixed

- Fixed an issue which caused a JavaScript exception error to pop up when executing a command action for which the command returned a non-zero exit code.

## [Kando 0.7.0](https://github.com/kando-menu/kando/releases/tag/v0.7.0)

<a href="https://www.youtube.com/watch?v=Tv9kRgxygA4">
<img align="right" width="400px" src="img/player07.jpg"></img>
</a>

**Release Date:** 2024-04-21

#### :tada: Added

- The Add-New-Item tab! You can now add new items to the menu by dragging them from the toolbar to the menu preview. It's not yet possible to edit the items, but this is the next major step towards a fully functional menu editor.
- The Stash! You can now temporarily store menu items in the stash and later move them back to the menu. This is useful if you want to reorganize your menus or move things from one menu to another.
- The possibility to move menu items to the trash. They can be restored from the trash by dragging them back to the menu.

#### :wrench: Changed

- Menu buttons in the toolbar of the menu editor have now a maximum width. They will not span the whole width of the toolbar anymore.
- Dragged menu items now have a subtle backdrop blur.
- If a dragged item from the toolbar is not successfully dropped somewhere, there will now be an animation of the item moving back to its original position.
- To support drag-and-drop operations from the toolbar to the menu preview, some code refactoring was necessary. Also, item types are now much less hard-coded and much more modular, which also involved much refactoring. Both changes should not be visible to the user, but if you experience any issues in the menu editor, please let me know!

#### :bug: Fixed

- Loosing menu items when pressing the <kbd>Escape</kbd> key in the menu editor during a drag operation. Now, the drag operation will be properly cancelled, and the menu editor will not be closed.
- A weird issue on Windows where closing the menu left a small unclickable area in the bottom left of the screen. See [#375](https://github.com/kando-menu/kando/issues/375) for details.

## [Kando 0.6.0](https://github.com/kando-menu/kando/releases/tag/v0.6.0)

<a href="https://www.youtube.com/watch?v=8O5N6uS3cLo">
<img align="right" width="400px" src="img/player06.jpg"></img>
</a>

**Release Date:** 2024-03-29

#### :tada: Added

- The possibility to use emojis as menu item icons. Just use `"iconTheme": "emoji"` and for instance `"icon": "🚀"` in your `menus.json`.
- The possibility to select the to-be-edited menu in the menu editor.
- The possibility to add new menus in the editor. This is not yet very useful as there is no way to edit the menus yet, but it's a another step towards a fully functional menu editor.
- The possibility to delete menus in the editor. Simply drag an item from the menu list to the trash tab in the toolbar! You can also restore deleted menus from the trash by dragging them back to the menu list. It's not yet possible to delete menu items from the preview.
- The possibility to lock item positions in the menu preview of the editor. Locked items cannot be reordered but moved to a fixed angle instead.
- The possibility to close the menu with the right mouse button.
- A subtle pulse animation to the drop indicator in the menu editor's preview.
- Support for Plasma 6.
- Support for Wayland on GNOME 46 via an update to the [🐚 Kando GNOME Shell integration extension](https://github.com/kando-menu/gnome-shell-integration).

#### :wrench: Changed

- Significantly improved the algorithm which calculates the drop location when dragging an item in the menu editor's preview. There are still some weird edge cases especially in the presence of fixed angles, but it should work much better now.
- The sizing and layout of the editor components now depends on the window size. The menu editor will now look much better on small and large screens.
- The drop indicator in the menu editor's preview will now move to submenus or the back-navigation button when an item is dragged over them.
- The icons of the menu are now cropped to a circle with some small padding. This improves the look of menu icons which before touched the border of the item.
- The menu editor now uses some subtle backdrop blur for the sidebar to reduce visual clutter.
- The mouse cursor will now change to a grabbing hand when moving an item in the menu editor's preview.
- The word wrapping in the menu's center text has been improved, and any overflowing text is now hidden.
- The SCSS source code of Kando has received a major cleanup. It is now much better documented and structured.
- If no menus are configured, Kando will recreate the default prototype menu on startup. This is useful if you accidentally removed all menus from the configuration file.

#### :bug: Fixed

- An issue which prevented the app from starting if no shortcut was configured for a menu.


## [Kando 0.5.0](https://github.com/kando-menu/kando/releases/tag/v0.5.0)

<a href="https://www.youtube.com/watch?v=rLJ1-z9i3cI">
<img align="right" width="400px" src="img/player05.jpg"></img>
</a>

**Release Date:** 2024-01-29

#### :tada: Added

- The first component of the menu editor: **The menu preview!** This shows a preview of the menu which is currently being edited. For now, it can be used to...
  * Reorder menu items.
  * Drop menu items into submenus.
  * Move menu items to the parent level.
  * Any changes will be saved to the menu configuration file when the editor is closed.
- Some initial documentation. You can read it [here](https://github.com/kando-menu/kando/blob/main/docs/README.md).
- A console message when a second instance of Kando is launched. Before, the second instance would just silently quit.

#### :wrench: Changed

- The item positioning code has been slightly changed: If no fixed angle is given, the first child will now be positioned at the first valid position counting clockwise from the top. Before, it was positioned at the position closest to the top, which could have been slightly counter-clockwise as well.
- The menu is now hidden when the user exits the menu editor.
- Some parts of the rendering code have been refactored. This should not change anything for the user, but it makes the code more readable and maintainable.

#### :bug: Fixed

- Global shortcuts on KDE Wayland which were broken due to a regression.
- Opening the menu on KDE Wayland when no window was focused.

## [Kando 0.4.1](https://github.com/kando-menu/kando/releases/tag/v0.4.1)

**Release Date:** 2024-01-15

#### :bug: Fixed

- The macOS M1 binaries are now created on one of GitHub's [large macOS runners](https://docs.github.com/en/actions/using-github-hosted-runners/about-larger-runners/about-larger-runners) which run on actual M1 hardware. This should fix the issue where the arm64 binaries did not work on M1 Macs.


## [Kando 0.4.0](https://github.com/kando-menu/kando/releases/tag/v0.4.0)

<a href="https://www.youtube.com/watch?v=GdbM-YxesC8">
<img align="right" width="400px" src="img/player04.jpg"></img>
</a>

**Release Date:** 2024-01-11

#### :tada: Added

- **A new backend for macOS!**
  - This new native backend uses Objective-C++ and supports all required features for Kando. It can be used to synthesize keyboard and mouse events and to get the name and application of the currently focused window.
  - There are signed and notarized binaries for x86_64 and arm64 available on the [releases page](https://github.com/kando-menu/kando/releases). For now, I cannot test the arm64 version, so please let me know if it works for you!
  - I am still very new to macOS development, so please let me know if you encounter any issues!
- CodeQL analysis. This is a static analysis tool which is used to find bugs and security vulnerabilities in the code. It is now integrated into the CI pipeline and will run on every commit.

#### :wrench: Changed

- When installed, the app is now called "Kando" instead of "kando".
- The X11 backend has been refactored to use a more object-oriented approach. Now it is more inlined with the other native backends.
- The Windows backend has been refactored to use a more object-oriented approach. Now it is more inlined with the other native backends.
- On Windows, the menu window is now minimized instead of hidden when the menu is closed. This allows for a smoother transition when opening the menu again.
- Replaced the switch-virtual-desktop example action with a <kbd>Ctrl</kbd>+<kbd>Z</kbd> example action.

#### :bug: Fixed

- Input focus after closing the menu on Windows. Now, the window which had focus before opening the menu will regain focus. Thanks to [@mmikeww](https://github.com/mmikeww) for this fix!
- Synthesizing key events on Windows which have _extended scan codes_ like for instance the <kbd>Win</kbd> key.

## [Kando 0.3.0](https://github.com/kando-menu/kando/releases/tag/v0.3.0)

<a href="https://www.youtube.com/watch?v=7vVdJ9LORAM">
<img align="right" width="400px" src="img/player03.jpg"></img>
</a>

**Release Date:** 2023-12-22

#### :tada: Added

- The possibility to **execute some specific actions when a menu item is selected**. This is the first step towards making Kando actually useful! To use this, you will have to edit your menu configuration file for now. This is located at `~/.config/kando/menus.json` (Linux) or `%appdata%\kando\menus.json` (Windows). Change the `type` of an item to one of the options below and add a `"data": { ... }` object with additional parameters. Kando will automatically reload the menu configuration file when you save it.
  - `"type": "command"`: This will execute a shell command. The command is specified in the `"data"` object. For instance, you can use `"data": { "command": "firefox" }` to open Firefox on Linux.
  - `"type": "uri"`: This will open a URI. The URI is specified in the `"data"` object. For instance, you can use `"data": { "uri": "https://github.com/kando-menu/kando" }` to open the Kando website.
  - `"type": "hotkey"`: This will simulate the given keyboard shortcut. The keys are given in the `"data"` object. For instance, you can use `"data": { "hotkey": "Control+V", "delayed": true }` to paste your clipboard content. If you set `"delayed"` to `true`, Kando will wait until its own window is closed before simulating the hotkey.
- Support for **multiple menus**. You can now add multiple menu configurations to the `menus.json` file with different shortcuts each. Each menu has to have a unique name.
- Support for the `centered` property in the menu configuration. If this is set to `true`, **the menu will be opened in the center of the screen** instead of at the mouse pointer.
- A **new icon theme**: [Simple Icons](https://simpleicons.org/). This is a huge collection of icons for many different applications. You can use them in your menu configuration like this: `"icon": "firefox", "iconTheme": "simple-icons"`.
- The possibility to **open a specific menu from the command line**. You can use `kando --menu <name>` to open a specific menu. This also works when Kando is already running. In this case, a message will be sent to the running instance of Kando which will then open the requested menu.
- **Restoring of the sidebar visibility**. This is now stored in the application settings. This means that the sidebar will remain hidden when you restart Kando.
- A **new example action** in the sidebar which runs any given shell command. You can type a command into a text entry and Kando will execute it when you press enter. This will be one of the most basic actions in Kando.

#### :bug: Fixed

- Simulating the `MediaTrackPrevious`, `MediaTrackNext`, `MediaPlayPause`, and `MediaStop` keys on Linux.
- Loading of invalid menu configuration files. This no longer crashes Kando, but shows an error message in the console instead. Kando will fall back to the default configuration in this case.
- The `children` property of nodes in the menu configuration is now optional. Hence, leaf nodes do not have to have an empty `children` array anymore.
- Overwriting invalid menu configuration files. Instead of overwriting with the default settings, Kando will not touch invalid configuration files anymore.
- Alignment of the text on the center item. Before, it used to be left aligned if the text wrapped to multiple lines. Now, it is always centered.

#### :fire: Removed

- Showing the prototype menu when launching a second instance of Kando. As we now support multiple menus, this is no longer useful. Instead, you can now use the `--menu <name>` command line argument to open a specific menu.

## [Kando 0.2.0](https://github.com/kando-menu/kando/releases/tag/v0.2.0)

<a href="https://www.youtube.com/watch?v=hQGNSvu8IXY">
<img align="right" width="400px" src="img/player02.jpg"></img>
</a>

**Release Date:** 2023-11-24

#### :tada: Added

- A new backend for [Hyprland](https://hyprland.org/). This backend uses the [virtual-pointer](https://wayland.app/protocols/wlr-virtual-pointer-unstable-v1) and [virtual-keyboard](https://wayland.app/protocols/virtual-keyboard-unstable-v1) Wayland protocols to simulate mouse and keyboard input. In addition, it uses `hyprctl` to get the name of the currently focused window as well as the current pointer location. Global shortcuts are bound via the [hyprland-global-shortcuts](https://github.com/hyprwm/hyprland-protocols/blob/main/protocols/hyprland-global-shortcuts-v1.xml) protocol.
- Callbacks which called whenever menu items are hovered, unhovered, or selected. There is a fourth callback which is executed when a selection is aborted. Later, we will use these events to actually make something happen when items are selected in the menu.
- Initial support for persistent settings. Some settings (like the demo menu layout) are now saved and loaded to / from a file in the user's home directory (e.g. `~/.config/kando/` on Linux).
- Some initial code for the menu editor. This is not yet functional, but you can already open it by clicking the small gear icon in the bottom right corner of the screen when the demo menu is shown. [You can read more about the future plans for the menu editor](https://ko-fi.com/post/Editor-Mockups-U6U1PD0K8)!

#### :wrench: Changed

- Large parts of the code have been refactored. For instance, by using the template engine [Handlebars](https://handlebarsjs.com/), the code is now much more readable and maintainable.

## [Kando 0.1.0](https://github.com/kando-menu/kando/releases/tag/v0.1.0)

<a href="https://www.youtube.com/watch?v=ZTdfnUDMO9k">
<img align="right" width="400px" src="img/player01.jpg"></img>
</a>

**Release Date:** 2023-08-21

#### :tada: Added

- All initial features of the Tech-Demo. It's not a functional menu yet, but it already demonstrates the basic concepts. The following features are implemented:
  - Backends for Windows and Linux. On Linux, many X11-based window managers and KDE and GNOME on Wayland are supported.
  - Opening and closing a hard-coded example menu with about 400 entries.
  - Navigation in the menu using point-and-click.
  - Navigation in the menu using mouse gestures.
  - A short tutorial explaining the basic concepts.

<p align="center"><img src ="img/hr.svg" /></p>
