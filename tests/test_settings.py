import importlib
import json
import sys
import tempfile
import types
import unittest
from pathlib import Path


class SettingsTests(unittest.IsolatedAsyncioTestCase):
    async def test_custom_sort_defaults_and_persists(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            sys.modules["decky"] = types.SimpleNamespace(DECKY_PLUGIN_SETTINGS_DIR=str(root), DECKY_PLUGIN_RUNTIME_DIR=str(root))
            module = importlib.import_module("main")
            plugin = module.Plugin()
            await plugin._main()
            self.assertTrue(plugin.settings["custom_sort"])
            await plugin.set_setting("custom_sort", False)
            restored = module.Plugin()
            await restored._main()
            self.assertFalse(restored.settings["custom_sort"])
            with self.assertRaises(ValueError):
                await restored.set_setting("custom_sort", 1)
            await restored.set_setting("custom_sort", True)
            self.assertTrue(restored.settings["custom_sort"])
            sys.modules.pop("main", None)
            sys.modules.pop("decky", None)

    async def test_legacy_colors_enable_advanced_but_new_disabled_settings_stay_disabled(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            sys.modules["decky"] = types.SimpleNamespace(DECKY_PLUGIN_SETTINGS_DIR=str(root), DECKY_PLUGIN_RUNTIME_DIR=str(root))
            module = importlib.import_module("main")
            path = root / "settings.json"
            color = "hsla(120, 50%, 50%, 1)"
            path.write_text(json.dumps({"style": "glass", "advanced_colors": {"glass": False}, "style_colors": {"glass": {"text": color}}, "accent_colors": {"installable": color}}))
            plugin = module.Plugin()
            await plugin._main()
            self.assertTrue(plugin.settings["advanced_colors"]["glass"])
            self.assertEqual(plugin.settings["style_accent_colors"]["glass"]["installable"], color)
            await plugin.set_advanced_colors("glass", False)
            restored = module.Plugin()
            await restored._main()
            self.assertFalse(restored.settings["advanced_colors"]["glass"])
            self.assertEqual(restored.settings["style_colors"]["glass"]["text"], color)
            sys.modules.pop("main", None)
            sys.modules.pop("decky", None)

    async def test_existing_settings_migrate_and_style_colors_reset_independently(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            sys.modules["decky"] = types.SimpleNamespace(DECKY_PLUGIN_SETTINGS_DIR=str(root), DECKY_PLUGIN_RUNTIME_DIR=str(root))
            module = importlib.import_module("main")
            (root / "settings.json").write_text(json.dumps({"installed": False, "download": True}))
            plugin = module.Plugin()
            await plugin._main()
            self.assertFalse(plugin.settings["installed"])
            self.assertEqual(plugin.settings["portrait_position"], "top")
            self.assertEqual(plugin.settings["landscape_position"], "right")
            self.assertEqual(plugin.settings["advanced_colors"], {})
            await plugin.set_advanced_colors("classic", True)
            await plugin.set_advanced_colors("glass", False)
            with self.assertRaises(ValueError):
                await plugin.set_advanced_colors("classic", 1)
            with self.assertRaises(ValueError):
                await plugin.set_advanced_colors("solid", True)
            await plugin.set_setting("accent_thickness", 5)
            with self.assertRaises(ValueError):
                await plugin.set_setting("accent_thickness", 11)
            await plugin.set_setting("portrait_position", "bottom")
            await plugin.set_style_color("glass", "text", "hsla(1, 2%, 3%, 1)")
            await plugin.set_style_color("classic", "text", "hsla(4, 5%, 6%, 1)")
            await plugin.set_accent_color("glass", "installable", "installable", "hsla(3, 4%, 5%, 1)")
            await plugin.set_accent_color("classic", "installable", "installable", "hsla(7, 8%, 9%, 1)")
            await plugin.set_advanced_colors("glass", False)
            self.assertEqual(plugin.settings["style_accent_colors"]["glass"]["installable"], "hsla(3, 4%, 5%, 1)")
            await plugin.set_advanced_colors("glass", True)
            await plugin.reset_style_colors("glass")
            restored = module.Plugin()
            await restored._main()
            self.assertEqual(restored.settings["portrait_position"], "bottom")
            self.assertEqual(restored.settings["accent_thickness"], 5)
            self.assertEqual(restored.settings["advanced_colors"], {"classic": True, "glass": True})
            await restored.set_advanced_colors("glass", False)
            await restored._main()
            self.assertFalse(restored.settings["advanced_colors"]["glass"])
            self.assertNotIn("glass", restored.settings["style_colors"])
            self.assertNotIn("glass", restored.settings["style_accent_colors"])
            self.assertEqual(restored.settings["style_accent_colors"]["classic"]["installable"], "hsla(7, 8%, 9%, 1)")
            self.assertEqual(restored.settings["style_colors"]["classic"]["text"], "hsla(4, 5%, 6%, 1)")
            (root / "settings.json").write_text(json.dumps({"style": "solid", "style_colors": {"solid": {"text": "hsla(4, 5%, 6%, 1)"}}}))
            migrated = module.Plugin()
            await migrated._main()
            self.assertEqual(migrated.settings["style"], "classic")
            self.assertTrue(migrated.settings["advanced_colors"]["classic"])
            self.assertEqual(migrated.settings["style_colors"]["classic"]["background"], "hsla(0, 0%, 0%, 1)")
            self.assertEqual(migrated.settings["style_colors"]["classic"]["text"], "hsla(4, 5%, 6%, 1)")
            with self.assertRaises(ValueError):
                await plugin.set_setting("portrait_position", "center")
            sys.modules.pop("main", None)
            sys.modules.pop("decky", None)


if __name__ == "__main__":
    unittest.main()
