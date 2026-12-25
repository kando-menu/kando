<!--
SPDX-FileCopyrightText: 2026 hikio-17
SPDX-License-Identifier: CC-BY-4.0
-->

# Fly-Pie menu importer

Fly-Pie and Kando both store their menus as JSON. `import_flypie_menus.py`
reads Fly-Pie's menu configuration and writes a `menus.json` file for Kando.

The script only uses the Python standard library, so no extra packages are
needed. Python 3.8 or newer is recommended.

## Usage

Read the Fly-Pie configuration with `dconf` and convert it:

```bash
dconf read /org/gnome/shell/extensions/flypie/menu-configuration \
    | python3 scripts/import_flypie_menus.py -o menus.json
```

You can also pass a JSON file as the first argument:

```bash
python3 scripts/import_flypie_menus.py flypie.json -o menus.json
```

Back up your current menu configuration, then replace it with the generated
file and restart Kando:

```bash
cp ~/.config/kando/menus.json ~/.config/kando/menus.json.backup
cp menus.json ~/.config/kando/menus.json
```

Kando loads `menus.json` from `~/.config/kando/` on Linux. If you enabled
portable mode, use the configured directory instead.

## What is imported

| Fly-Pie item | Kando item |
| --- | --- |
| Custom Menu (and legacy Submenu / Menu) | Submenu |
| Launch Application | Execute command |
| Open URI | Open URI |
| Activate Shortcut | Simulate hotkey |
| Open File | Open file |

Unsupported dynamic menu types (Clipboard, Devices, Bookmarks, System,
Favorites, Running Apps, Frequently Used, Main Menu) are imported as empty
submenus so that the pie layout is preserved. Pass `--skip-unsupported` to
drop them instead. Unsupported actions (Insert Text and D-Bus Signal) are
always skipped with a warning. Warnings are printed to stderr.

## Limitations

- **Icons:** Fly-Pie's built-in icons are mapped to freedesktop icon names and
  imported with Kando's `system` icon theme. Custom icon files cannot be
  imported and use `--fallback-icon` (default:
  `application-x-executable`).
- **Angles:** Item angles are not imported. Kando distributes the items
  evenly, and you can adjust the layout in the menu editor.
- **Shortcuts:** Fly-Pie's GTK accelerator syntax is converted to Kando's
  accelerator syntax when possible. Shortcuts that cannot be converted are
  left empty with a warning; set them in Kando's menu editor. Pass
  `--no-shortcuts` to skip shortcut conversion entirely.
- **Unsupported actions:** Insert Text and D-Bus Signal have no exact Kando
  equivalent, so they are skipped. The rest of the menu is still imported.

## Options

```text
usage: import_flypie_menus.py [-h] [-o OUTPUT] [--icon-theme ICON_THEME]
                              [--fallback-icon FALLBACK_ICON]
                              [--skip-unsupported] [--no-shortcuts]
                              [input]

positional arguments:
  input                 Fly-Pie JSON file, or '-' to read from stdin
                        (default: stdin)

options:
  -h, --help            show this help message and exit
  -o, --output OUTPUT   Write the Kando settings to this file instead of stdout
  --icon-theme ICON_THEME
                        Kando icon theme to use for imported items
                        (default: system)
  --fallback-icon FALLBACK_ICON
                        Icon used when Fly-Pie's icon cannot be mapped
                        (default: application-x-executable)
  --skip-unsupported    Drop unsupported Fly-Pie menu types instead of
                        importing empty submenus
  --no-shortcuts        Do not convert Fly-Pie shortcuts; they can be set in
                        Kando instead
```

## Tests

Run the unit tests from the repository root:

```bash
python3 -m unittest discover -s scripts -p "test_*.py" -v
```
