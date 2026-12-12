# SPDX-FileCopyrightText: 2026 hikio-17
# SPDX-License-Identifier: MIT

"""Unit tests for scripts/import_flypie_menus.py."""

from __future__ import annotations

import importlib.util
import json
import unittest
from pathlib import Path
from typing import Any, Dict, List

SCRIPT = Path(__file__).with_name("import_flypie_menus.py")
SPEC = importlib.util.spec_from_file_location("import_flypie_menus", SCRIPT)
assert SPEC is not None and SPEC.loader is not None
flypie = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(flypie)


class FlyPieConverterTests(unittest.TestCase):
    def convert(
        self, config: Any, **kwargs: Any
    ) -> "tuple[flypie.FlyPieConverter, Dict[str, Any]]":
        converter = flypie.FlyPieConverter(**kwargs)
        return converter, converter.convert(config)

    def test_converts_nested_menu_and_actions(self) -> None:
        config: List[Dict[str, Any]] = [
            {
                "name": "Main",
                "icon": "flypie-symbolic-#555",
                "shortcut": "<Control>space",
                "centered": True,
                "children": [
                    {
                        "type": "Command",
                        "name": "Terminal",
                        "icon": "utilities-terminal",
                        "data": {"command": "gnome-terminal"},
                    },
                    {
                        "type": "CustomMenu",
                        "name": "Web",
                        "icon": "web-browser",
                        "children": [
                            {
                                "type": "Uri",
                                "name": "GitHub",
                                "icon": "github",
                                "data": {"uri": "https://github.com"},
                            }
                        ],
                    },
                ],
            }
        ]

        converter, settings = self.convert(config)

        self.assertEqual(settings["version"], flypie.kando_version())
        self.assertEqual(len(settings["menus"]), 1)
        self.assertEqual(settings["collections"], flypie.DEFAULT_COLLECTIONS)

        menu = settings["menus"][0]
        self.assertEqual(menu["root"]["type"], "root")
        self.assertEqual(menu["root"]["name"], "Main")
        self.assertEqual(menu["root"]["icon"], "folder")
        self.assertEqual(menu["root"]["iconTheme"], "system")
        self.assertEqual(menu["shortcut"], "Control+Space")
        self.assertTrue(menu["useFixedPosition"])
        self.assertEqual(menu["fixedMenuPosition"], {"x": 0.5, "y": 0.5})

        terminal = menu["root"]["children"][0]
        self.assertEqual(terminal["type"], "button")
        self.assertEqual(terminal["icon"], "utilities-terminal")
        self.assertEqual(
            terminal["selectWorkflow"]["actions"],
            [
                {
                    "type": "execute-command",
                    "command": "gnome-terminal",
                    "detached": True,
                    "isolated": False,
                },
                {"type": "close-menu"},
            ],
        )

        web = menu["root"]["children"][1]
        self.assertEqual(web["type"], "submenu")
        self.assertEqual(web["children"][0]["name"], "GitHub")
        self.assertEqual(
            web["children"][0]["selectWorkflow"]["actions"][0],
            {"type": "open-uri", "uri": "https://github.com"},
        )
        self.assertEqual(converter.converted_actions, 2)
        self.assertEqual(converter.warnings, [])

    def test_converts_legacy_types_and_string_data(self) -> None:
        config = [
            {
                "name": "Old",
                "children": [
                    {
                        "type": "Submenu",
                        "name": "Apps",
                        "children": [
                            {
                                "type": "Command",
                                "name": "Legacy App",
                                "data": "legacy-app",
                            }
                        ],
                    }
                ],
            }
        ]

        _, settings = self.convert(config)

        submenu = settings["menus"][0]["root"]["children"][0]
        self.assertEqual(submenu["type"], "submenu")
        self.assertEqual(submenu["name"], "Apps")
        self.assertEqual(
            submenu["children"][0]["selectWorkflow"]["actions"][0]["command"],
            "legacy-app",
        )

    def test_converts_file_uri_and_shortcut_actions(self) -> None:
        config = [
            {
                "name": "Actions",
                "children": [
                    {"type": "File", "name": "Notes", "data": {"file": "/tmp/notes.txt"}},
                    {"type": "Uri", "name": "Site", "data": {"uri": "https://example.com"}},
                    {
                        "type": "Shortcut",
                        "name": "Terminal",
                        "data": {"shortcut": "<Control><Alt>t"},
                    },
                ],
            }
        ]

        _, settings = self.convert(config)
        children = settings["menus"][0]["root"]["children"]

        self.assertEqual(
            children[0]["selectWorkflow"]["actions"][0],
            {"type": "open-file", "path": "/tmp/notes.txt"},
        )
        self.assertEqual(
            children[1]["selectWorkflow"]["actions"][0],
            {"type": "open-uri", "uri": "https://example.com"},
        )
        self.assertEqual(
            children[2]["selectWorkflow"]["actions"][0],
            {"type": "simulate-hotkey", "hotkey": "Control+Alt+T"},
        )

    def test_unsupported_menu_becomes_an_empty_submenu(self) -> None:
        config = [
            {
                "name": "Main",
                "children": [
                    {
                        "type": "Clipboard",
                        "name": "Clipboard",
                        "icon": "flypie-menu-clipboard-symbolic-#c73",
                    }
                ],
            }
        ]

        converter, settings = self.convert(config)
        submenu = settings["menus"][0]["root"]["children"][0]

        self.assertEqual(submenu["type"], "submenu")
        self.assertEqual(submenu["name"], "Clipboard")
        self.assertEqual(submenu["icon"], "edit-paste")
        self.assertEqual(submenu["children"], [])
        self.assertEqual(converter.unsupported_items, 1)
        self.assertTrue(any("empty submenu" in warning for warning in converter.warnings))

    def test_skip_unsupported_drops_the_item(self) -> None:
        config = [
            {
                "name": "Main",
                "children": [
                    {"type": "Clipboard", "name": "Clipboard"},
                    {"type": "Command", "name": "Terminal", "data": {"command": "xterm"}},
                ],
            }
        ]

        converter, settings = self.convert(config, skip_unsupported=True)
        children = settings["menus"][0]["root"]["children"]

        self.assertEqual(len(children), 1)
        self.assertEqual(children[0]["name"], "Terminal")
        self.assertTrue(any("Skipping unsupported" in warning for warning in converter.warnings))

    def test_unsupported_action_is_skipped(self) -> None:
        config = [
            {
                "name": "Main",
                "children": [
                    {"type": "InsertText", "name": "Type", "data": {"text": "hello"}}
                ],
            }
        ]

        converter, settings = self.convert(config)

        self.assertEqual(settings["menus"][0]["root"]["children"], [])
        self.assertEqual(converter.unsupported_items, 1)
        self.assertTrue(any("InsertText" in warning for warning in converter.warnings))

    def test_shortcut_modifiers(self) -> None:
        cases = {
            "<Shift><Alt>F1": "Shift+Alt+F1",
            "<Primary>a": "Control+A",
            "<Super>space": "Super+Space",
            "<Meta>Return": "Super+Return",
            "<Control>Page_Up": "Control+PageUp",
        }

        for accelerator, expected in cases.items():
            with self.subTest(accelerator=accelerator):
                config = [
                    {
                        "name": "Main",
                        "children": [
                            {
                                "type": "Shortcut",
                                "name": "Test",
                                "data": {"shortcut": accelerator},
                            }
                        ],
                    }
                ]
                converter, settings = self.convert(config)
                self.assertEqual(
                    settings["menus"][0]["root"]["children"][0]["selectWorkflow"][
                        "actions"
                    ][0]["hotkey"],
                    expected,
                )
                self.assertEqual(converter.warnings, [])

    def test_media_keysyms(self) -> None:
        cases = {
            "AudioMute": "AudioVolumeMute",
            "AudioPlay": "MediaPlayPause",
            "AudioNext": "MediaTrackNext",
            "AudioPrev": "MediaTrackPrevious",
        }

        for shortcut, expected in cases.items():
            with self.subTest(shortcut=shortcut):
                config = [
                    {
                        "name": "Main",
                        "children": [
                            {
                                "type": "Shortcut",
                                "name": "Media",
                                "data": shortcut,
                            }
                        ],
                    }
                ]
                _, settings = self.convert(config)
                self.assertEqual(
                    settings["menus"][0]["root"]["children"][0]["selectWorkflow"][
                        "actions"
                    ][0]["hotkey"],
                    expected,
                )

    def test_unknown_shortcut_is_skipped(self) -> None:
        config = [
            {
                "name": "Main",
                "children": [
                    {
                        "type": "Shortcut",
                        "name": "Media",
                        "data": {"shortcut": "XF86AudioPlay"},
                    }
                ],
            }
        ]

        converter, settings = self.convert(config)

        self.assertEqual(settings["menus"][0]["root"]["children"], [])
        self.assertTrue(any("could not convert shortcut" in warning for warning in converter.warnings))

    def test_no_shortcuts_option(self) -> None:
        config = [{"name": "Main", "shortcut": "<Control>space", "children": []}]

        _, settings = self.convert(config, convert_shortcuts=False)

        self.assertEqual(settings["menus"][0]["shortcut"], "")

    def test_icons(self) -> None:
        converter = flypie.FlyPieConverter(fallback_icon="fallback-icon")
        cases = {
            "flypie-action-command-symbolic-#444": "application-x-executable",
            "flypie-custom-menu-symbolic-#fff": "folder",
            "utilities-terminal": "utilities-terminal",
            "/home/me/icon.png": "fallback-icon",
            "file:///home/me/icon.svg": "fallback-icon",
            "flypie-unknown-symbolic-#123": "fallback-icon",
            "": "fallback-icon",
            None: "fallback-icon",
        }

        for icon, expected in cases.items():
            with self.subTest(icon=icon):
                self.assertEqual(converter._icon(icon), expected)

    def test_menu_without_a_name_gets_a_readable_fallback(self) -> None:
        config = [{"children": [{"type": "Command", "data": {"command": "xterm"}}]}]

        _, settings = self.convert(config)

        self.assertEqual(settings["menus"][0]["root"]["name"], "menu #1")
        self.assertEqual(
            settings["menus"][0]["root"]["children"][0]["name"],
            "Launch Application",
        )

    def test_duplicate_menu_names_are_made_unique(self) -> None:
        config = [{"name": "Main", "children": []}, {"name": "Main", "children": []}]

        converter, settings = self.convert(config)

        self.assertEqual(settings["menus"][0]["root"]["name"], "Main")
        self.assertEqual(settings["menus"][1]["root"]["name"], "Main (2)")
        self.assertTrue(any("used more than once" in warning for warning in converter.warnings))

    def test_single_menu_and_wrapped_menu_lists_are_accepted(self) -> None:
        menu = {"name": "Main", "children": []}

        _, single = self.convert(menu)
        _, wrapped = self.convert({"menus": [menu]})

        self.assertEqual(single["menus"][0]["root"]["name"], "Main")
        self.assertEqual(wrapped["menus"][0]["root"]["name"], "Main")

    def test_empty_config_is_rejected(self) -> None:
        converter = flypie.FlyPieConverter()

        with self.assertRaises(ValueError):
            converter.convert([])

        with self.assertRaises(ValueError):
            flypie.loads_flypie_config("   ")

    def test_loads_plain_json(self) -> None:
        config = [{"name": "Main", "children": []}]
        self.assertEqual(flypie.loads_flypie_config(json.dumps(config)), config)

    def test_loads_dconf_quoted_json(self) -> None:
        config = [{"name": "Main", "children": []}]
        inner = json.dumps(config)

        for text in (json.dumps(inner), repr(inner)):
            with self.subTest(text=text):
                self.assertEqual(flypie.loads_flypie_config(text), config)


if __name__ == "__main__":
    unittest.main()
