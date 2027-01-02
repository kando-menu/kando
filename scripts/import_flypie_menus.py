#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 hikio-17
# SPDX-License-Identifier: MIT

"""Convert Fly-Pie menus to a Kando ``menus.json`` file.

Fly-Pie and Kando both store their menus as JSON, and the two formats are
similar enough that most menus can be converted automatically.  This script
reads the value of Fly-Pie's ``menu-configuration`` dconf key (or a JSON file
containing the same structure) and writes a settings file that Kando can load.

Supported Fly-Pie item types:

* ``CustomMenu`` (and the legacy ``Submenu`` / ``Menu`` types)
* ``Command`` (Launch Application)
* ``Uri`` (Open URI)
* ``Shortcut`` (Activate Shortcut)
* ``File`` (Open File)

Unsupported dynamic menu types (``Clipboard``, ``Devices``, ``Bookmarks``,
``System``, ``Favorites``, ``RunningApps``, ``FrequentlyUsed``, ``MainMenu``)
are imported as empty submenus by default so that the pie layout is preserved.
Pass ``--skip-unsupported`` to drop them instead.  Unsupported actions
(``InsertText`` and ``DBusSignal``) are always skipped with a warning.

Icons are imported with the ``system`` icon theme.  Fly-Pie's built-in icons
are mapped to their closest freedesktop names; custom icon files cannot be
imported and fall back to ``--fallback-icon``.  Angles are not imported;
Kando distributes the items evenly.  Shortcuts are converted from the GTK
accelerator syntax used by Fly-Pie to the Electron accelerator syntax used by
Kando when possible.

Usage::

    dconf read /org/gnome/shell/extensions/flypie/menu-configuration \
        | python3 scripts/import_flypie_menus.py -o menus.json

Back up ``~/.config/kando/menus.json`` before replacing it with the generated
file.
"""

from __future__ import annotations

import argparse
import ast
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

# Kando refuses to load a settings file without a version field (it would be
# treated as a pre-3.0 file and migrated), so we always write one.  The value
# is replaced by the version from package.json when the script is run from a
# checkout of the Kando repository.
FALLBACK_KANDO_VERSION = "3.0.0"

DEFAULT_ICON_THEME = "system"
DEFAULT_FALLBACK_ICON = "application-x-executable"

DEFAULT_COLLECTIONS = [
    {
        "name": "Favorites",
        "icon": "favorite",
        "iconTheme": "material-symbols-rounded",
        "tags": ["favs"],
    }
]

# Fly-Pie's built-in icons use a "-#rrggbb" / "-#rgb" suffix for their accent
# color.  Kando cannot use these, so map the names to freedesktop icons.
FLYPIE_ICON_MAP = {
    "flypie-symbolic": "folder",
    "flypie-custom-menu-symbolic": "folder",
    "flypie-action-command-symbolic": "application-x-executable",
    "flypie-action-uri-symbolic": "web-browser",
    "flypie-action-shortcut-symbolic": "preferences-desktop-keyboard",
    "flypie-action-file-symbolic": "document-open",
    "flypie-action-text-symbolic": "insert-text",
    "flypie-action-dbus-symbolic": "utilities-terminal",
    "flypie-menu-clipboard-symbolic": "edit-paste",
    "flypie-menu-devices-symbolic": "drive-harddisk",
    "flypie-menu-bookmarks-symbolic": "user-bookmarks",
    "flypie-menu-system-symbolic": "preferences-system",
    "flypie-menu-favorites-symbolic": "emblem-favorite",
    "flypie-menu-running-apps-symbolic": "application-x-executable",
    "flypie-menu-frequently-used-symbolic": "starred",
    "flypie-menu-main-menu-symbolic": "start-here",
}

FLYPIE_ICON_COLOR = re.compile(r"-#[0-9a-fA-F]{3,8}$")

MENU_TYPES = {"CustomMenu", "Submenu", "Menu"}
UNSUPPORTED_MENU_TYPES = {
    "Clipboard",
    "Devices",
    "Bookmarks",
    "System",
    "Favorites",
    "RunningApps",
    "FrequentlyUsed",
    "MainMenu",
}
ACTION_TYPES = {"Command", "Uri", "Shortcut", "File"}

TYPE_LABELS = {
    "CustomMenu": "Custom Menu",
    "Submenu": "Submenu",
    "Menu": "Menu",
    "Command": "Launch Application",
    "Uri": "Open URI",
    "Shortcut": "Activate Shortcut",
    "File": "Open File",
    "Clipboard": "Clipboard",
    "Devices": "Devices",
    "Bookmarks": "Bookmarks",
    "System": "System",
    "Favorites": "Favorites",
    "RunningApps": "Running Apps",
    "FrequentlyUsed": "Frequently Used",
    "MainMenu": "Main Menu",
    "InsertText": "Insert Text",
    "DBusSignal": "D-Bus Signal",
}

MODIFIER_MAP = {
    "control": "Control",
    "ctrl": "Control",
    "primary": "Control",
    "shift": "Shift",
    "alt": "Alt",
    "mod1": "Alt",
    "super": "Super",
    "meta": "Super",
    "mod4": "Super",
    "hyper": "Super",
}

# Fly-Pie also accepts bare X11 keysym names for multimedia keys.  Map the
# common ones to the names Kando's key mapper understands.
KEYSYM_MAP = {
    "audiomute": "AudioVolumeMute",
    "audiolowervolume": "AudioVolumeDown",
    "audioraisevolume": "AudioVolumeUp",
    "audioplay": "MediaPlayPause",
    "audiostop": "MediaStop",
    "audionext": "MediaTrackNext",
    "audioprev": "MediaTrackPrevious",
    "audiomedia": "MediaSelect",
}

KEY_MAP = {
    "space": "Space",
    "return": "Return",
    "enter": "Return",
    "escape": "Escape",
    "esc": "Escape",
    "tab": "Tab",
    "backspace": "Backspace",
    "delete": "Delete",
    "insert": "Insert",
    "home": "Home",
    "end": "End",
    "page_up": "PageUp",
    "pageup": "PageUp",
    "page_down": "PageDown",
    "pagedown": "PageDown",
    "up": "Up",
    "down": "Down",
    "left": "Left",
    "right": "Right",
    "plus": "Plus",
    "minus": "-",
    "comma": ",",
    "period": ".",
    "slash": "/",
    "backslash": "\\",
    "semicolon": ";",
    "apostrophe": "'",
    "bracketleft": "[",
    "bracketright": "]",
    "grave": "`",
    "print": "PrintScreen",
    "pause": "Pause",
    "menu": "Menu",
    "caps_lock": "Capslock",
    "num_lock": "Numlock",
    "scroll_lock": "Scrolllock",
}


def loads_flypie_config(text: str) -> Any:
    """Parse Fly-Pie's menu configuration from JSON or dconf output.

    ``dconf read`` prints the value as a quoted GVariant string, while other
    tools may produce plain JSON.  Both forms are accepted.
    """
    text = text.strip()
    if not text:
        raise ValueError("The input is empty.")

    try:
        value = json.loads(text)
    except json.JSONDecodeError:
        pass
    else:
        if not isinstance(value, str):
            return value
        # A dconf value can be a quoted JSON string; parse its contents.
        try:
            return json.loads(value)
        except json.JSONDecodeError as error:
            raise ValueError("The quoted dconf value does not contain valid JSON.") from error

    try:
        value = ast.literal_eval(text)
    except (ValueError, SyntaxError) as error:
        raise ValueError("The input is neither JSON nor a quoted dconf value.") from error

    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError as error:
            raise ValueError("The quoted dconf value does not contain valid JSON.") from error

    return value


def kando_version() -> str:
    """Return the Kando version from the surrounding checkout, if available."""
    package_json = Path(__file__).resolve().parent.parent / "package.json"
    try:
        data = json.loads(package_json.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return FALLBACK_KANDO_VERSION

    version = data.get("version")
    return version if isinstance(version, str) and version else FALLBACK_KANDO_VERSION


class FlyPieConverter:
    """Convert a Fly-Pie menu configuration to Kando menu settings."""

    def __init__(
        self,
        icon_theme: str = DEFAULT_ICON_THEME,
        fallback_icon: str = DEFAULT_FALLBACK_ICON,
        skip_unsupported: bool = False,
        convert_shortcuts: bool = True,
    ) -> None:
        self.icon_theme = icon_theme
        self.fallback_icon = fallback_icon
        self.skip_unsupported = skip_unsupported
        self.convert_shortcuts = convert_shortcuts
        self.warnings: List[str] = []
        self.converted_actions = 0
        self.unsupported_items = 0

    def convert(self, config: Any) -> Dict[str, Any]:
        menus = self._menu_list(config)
        converted: List[Dict[str, Any]] = []
        names: Dict[str, int] = {}

        for index, menu in enumerate(menus):
            if not isinstance(menu, dict):
                self.warnings.append(
                    f"Skipping menu #{index + 1}: expected an object, got "
                    f"{type(menu).__name__}."
                )
                continue

            kando_menu = self._convert_menu(menu, f"menu #{index + 1}")
            name = kando_menu["root"]["name"]
            names[name] = names.get(name, 0) + 1
            if names[name] > 1:
                # Kando's menu editor uses names to tell menus apart.
                kando_menu["root"]["name"] = f"{name} ({names[name]})"
                self.warnings.append(
                    f"Menu name {name!r} is used more than once; renamed the duplicate "
                    f"to {kando_menu['root']['name']!r}."
                )
            converted.append(kando_menu)

        if not converted:
            raise ValueError("No Fly-Pie menus were found in the input.")

        return {
            "version": kando_version(),
            "menus": converted,
            "collections": [dict(collection) for collection in DEFAULT_COLLECTIONS],
        }

    def _menu_list(self, config: Any) -> List[Any]:
        if isinstance(config, list):
            return config
        if isinstance(config, dict):
            if isinstance(config.get("menus"), list):
                return config["menus"]
            # A single menu object has a name (and usually children); a bare
            # wrapper may only have a children list.
            if "name" in config or "icon" in config:
                return [config]
            if isinstance(config.get("children"), list):
                return config["children"]
        raise ValueError(
            "Expected a list of Fly-Pie menus, a menu object, or an object with a "
            "'menus' list."
        )

    def _convert_menu(self, menu: Dict[str, Any], path: str) -> Dict[str, Any]:
        name = self._name(menu, path)
        if not isinstance(menu.get("name"), str) or not menu["name"].strip():
            # A Fly-Pie menu usually has a name; use the readable path as a
            # last resort instead of the generic child-item fallback.
            name = path
        root = {
            "type": "root",
            "name": name,
            "icon": self._icon(menu.get("icon"), "folder"),
            "iconTheme": self.icon_theme,
            "activateWorkflow": {
                "quickSelectKey": "Backspace",
                "actions": [{"type": "close-menu"}],
            },
            "children": self._convert_children(menu.get("children"), f"{name}"),
        }

        shortcut = ""
        raw_shortcut = menu.get("shortcut")
        if self.convert_shortcuts and isinstance(raw_shortcut, str) and raw_shortcut.strip():
            converted = self._shortcut(raw_shortcut)
            if converted is None:
                self.warnings.append(
                    f"Could not convert shortcut {raw_shortcut!r} of menu {name!r}; "
                    "set it in Kando instead."
                )
            else:
                shortcut = converted

        return {
            "root": root,
            "shortcut": shortcut,
            "shortcutID": "",
            "useFixedPosition": bool(menu.get("centered", False)),
            "fixedMenuPosition": {"x": 0.5, "y": 0.5},
            "anchored": False,
            "hoverMode": False,
            "tags": [],
        }

    def _convert_children(self, children: Any, path: str) -> List[Dict[str, Any]]:
        if not isinstance(children, list):
            return []

        converted: List[Dict[str, Any]] = []
        for index, child in enumerate(children):
            item = self._convert_item(child, path, index)
            if item is not None:
                converted.append(item)
        return converted

    def _convert_item(
        self, item: Any, parent: str, index: int
    ) -> Optional[Dict[str, Any]]:
        path = self._item_path(parent, item, index)

        if not isinstance(item, dict):
            self.warnings.append(
                f"Skipping {path}: expected an object, got {type(item).__name__}."
            )
            return None

        item_type = item.get("type")
        if item_type is None:
            item_type = "CustomMenu" if "children" in item else None

        if item_type in MENU_TYPES:
            return self._submenu(item, path)

        if item_type in UNSUPPORTED_MENU_TYPES:
            self.unsupported_items += 1
            if self.skip_unsupported:
                self.warnings.append(
                    f"Skipping unsupported Fly-Pie menu type {item_type!r} at {path}."
                )
                return None
            self.warnings.append(
                f"Importing unsupported Fly-Pie menu type {item_type!r} at {path} as "
                "an empty submenu."
            )
            return self._submenu(item, path, children=[])

        if item_type == "Command":
            return self._command(item, path)
        if item_type == "Uri":
            return self._uri(item, path)
        if item_type == "Shortcut":
            return self._shortcut_item(item, path)
        if item_type == "File":
            return self._file(item, path)

        self.unsupported_items += 1
        self.warnings.append(
            f"Skipping unsupported Fly-Pie item type {item_type!r} at {path}."
        )
        return None

    def _submenu(
        self,
        item: Dict[str, Any],
        path: str,
        children: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        if children is None:
            children = self._convert_children(item.get("children"), path)
        return {
            "type": "submenu",
            "name": self._name(item, path),
            "icon": self._icon(item.get("icon"), "folder"),
            "iconTheme": self.icon_theme,
            "activateWorkflow": {
                "quickSelectKey": "Backspace",
                "actions": [{"type": "close-submenu"}],
            },
            "children": children,
        }

    def _button(
        self, item: Dict[str, Any], path: str, action: Dict[str, Any]
    ) -> Dict[str, Any]:
        self.converted_actions += 1
        return {
            "type": "button",
            "name": self._name(item, path),
            "icon": self._icon(item.get("icon"), self.fallback_icon),
            "iconTheme": self.icon_theme,
            "selectWorkflow": {"actions": [action, {"type": "close-menu"}]},
        }

    def _command(self, item: Dict[str, Any], path: str) -> Optional[Dict[str, Any]]:
        command = self._data_value(item, "command").strip()
        if not command:
            self.warnings.append(f"Skipping {path}: the Launch Application has no command.")
            return None
        return self._button(
            item,
            path,
            {
                "type": "execute-command",
                "command": command,
                "detached": True,
                "isolated": False,
            },
        )

    def _uri(self, item: Dict[str, Any], path: str) -> Optional[Dict[str, Any]]:
        uri = self._data_value(item, "uri").strip()
        if not uri:
            self.warnings.append(f"Skipping {path}: the Open URI item has no URI.")
            return None
        return self._button(item, path, {"type": "open-uri", "uri": uri})

    def _shortcut_item(
        self, item: Dict[str, Any], path: str
    ) -> Optional[Dict[str, Any]]:
        raw_shortcut = self._data_value(item, "shortcut").strip()
        if not raw_shortcut:
            self.warnings.append(f"Skipping {path}: the Activate Shortcut item is empty.")
            return None

        hotkey = self._shortcut(raw_shortcut)
        if hotkey is None:
            self.warnings.append(
                f"Skipping {path}: could not convert shortcut {raw_shortcut!r}."
            )
            return None

        return self._button(item, path, {"type": "simulate-hotkey", "hotkey": hotkey})

    def _file(self, item: Dict[str, Any], path: str) -> Optional[Dict[str, Any]]:
        file_path = self._data_value(item, "file").strip()
        if not file_path:
            self.warnings.append(f"Skipping {path}: the Open File item has no path.")
            return None
        return self._button(item, path, {"type": "open-file", "path": file_path})

    def _data_value(self, item: Dict[str, Any], key: str) -> str:
        data = item.get("data")
        if isinstance(data, str):
            # Fly-Pie 3 and earlier stored the value directly.
            return data
        if isinstance(data, dict):
            value = data.get(key)
            if isinstance(value, str):
                return value
        return ""

    def _name(self, item: Dict[str, Any], path: str) -> str:
        name = item.get("name")
        if isinstance(name, str) and name.strip():
            return name.strip()
        item_type = item.get("type")
        return TYPE_LABELS.get(item_type, "Unnamed item")

    def _icon(self, icon: Any, fallback: Optional[str] = None) -> str:
        fallback = fallback or self.fallback_icon
        if not isinstance(icon, str) or not icon.strip():
            return fallback

        icon = icon.strip()
        if icon.startswith("/") or icon.startswith("file://"):
            # Fly-Pie allows custom icon files; Kando's system theme only knows
            # icon names, so there is nothing sensible to map these to.
            return fallback

        base = FLYPIE_ICON_COLOR.sub("", icon)
        mapped = FLYPIE_ICON_MAP.get(base)
        if mapped:
            return mapped
        if base.startswith("flypie-"):
            return fallback
        return base

    def _shortcut(self, shortcut: str) -> Optional[str]:
        text = shortcut.strip()
        if not text:
            return None

        modifiers: List[str] = []
        remaining = text
        while remaining.startswith("<"):
            end = remaining.find(">")
            if end == -1:
                return None
            modifier = remaining[1:end].strip().lower()
            mapped = MODIFIER_MAP.get(modifier)
            if mapped is None:
                return None
            if mapped not in modifiers:
                modifiers.append(mapped)
            remaining = remaining[end + 1 :]

        key = remaining.strip()
        if not key:
            return None

        lowered = key.lower()
        if lowered in KEYSYM_MAP:
            key = KEYSYM_MAP[lowered]
        elif lowered in KEY_MAP:
            key = KEY_MAP[lowered]
        elif re.fullmatch(r"f(?:[1-9]|1[0-9]|2[0-4])", lowered):
            key = "F" + lowered[1:]
        elif len(key) == 1:
            key = key.upper() if key.isalpha() else key
        elif re.fullmatch(r"[a-z][a-z0-9_]*", lowered):
            # An unknown namable keysym; do not guess an Electron key name.
            return None
        else:
            return None

        return "+".join(modifiers + [key])

    def _item_path(self, parent: str, item: Any, index: int) -> str:
        if isinstance(item, dict):
            name = item.get("name")
            if isinstance(name, str) and name.strip():
                return f"{parent} > {name.strip()}"
        return f"{parent} > item {index + 1}"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Convert Fly-Pie menus to a Kando menus.json file.",
    )
    parser.add_argument(
        "input",
        nargs="?",
        default="-",
        help="Fly-Pie JSON file, or '-' to read from stdin (default: stdin).",
    )
    parser.add_argument(
        "-o",
        "--output",
        help="Write the Kando settings to this file instead of stdout.",
    )
    parser.add_argument(
        "--icon-theme",
        default=DEFAULT_ICON_THEME,
        help=f"Kando icon theme to use for imported items (default: {DEFAULT_ICON_THEME}).",
    )
    parser.add_argument(
        "--fallback-icon",
        default=DEFAULT_FALLBACK_ICON,
        help=f"Icon used when Fly-Pie's icon cannot be mapped (default: {DEFAULT_FALLBACK_ICON}).",
    )
    parser.add_argument(
        "--skip-unsupported",
        action="store_true",
        help="Drop unsupported Fly-Pie menu types instead of importing empty submenus.",
    )
    parser.add_argument(
        "--no-shortcuts",
        action="store_true",
        help="Do not convert Fly-Pie shortcuts; they can be set in Kando instead.",
    )
    return parser


def main(argv: Optional[List[str]] = None) -> int:
    args = build_parser().parse_args(argv)

    try:
        if args.input == "-":
            text = sys.stdin.read()
        else:
            text = Path(args.input).read_text(encoding="utf-8")

        config = loads_flypie_config(text)
        converter = FlyPieConverter(
            icon_theme=args.icon_theme,
            fallback_icon=args.fallback_icon,
            skip_unsupported=args.skip_unsupported,
            convert_shortcuts=not args.no_shortcuts,
        )
        settings = converter.convert(config)
        output = json.dumps(settings, indent=2, ensure_ascii=False) + "\n"

        if args.output:
            Path(args.output).write_text(output, encoding="utf-8")
        else:
            sys.stdout.write(output)

        for warning in converter.warnings:
            print(f"warning: {warning}", file=sys.stderr)

        print(
            f"Converted {len(settings['menus'])} menu(s) and "
            f"{converter.converted_actions} action item(s); "
            f"skipped or replaced {converter.unsupported_items} unsupported item(s).",
            file=sys.stderr,
        )
        return 0
    except (OSError, ValueError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
