import asyncio
import json
import os
import sys
from pathlib import Path

import decky

# Decky loads this file directly, so add the plugin directory for imports.
plugin_dir = str(Path(__file__).resolve().parent)
if plugin_dir not in sys.path:
    sys.path.insert(0, plugin_dir)

from size_viewer.storage import installed_size, library_disks
from size_viewer.estimate import DownloadEstimator
from size_viewer.cache import SizeCache
from size_viewer.appearance import STYLES, PLACEMENTS, ROLES, valid_color, valid_style_colors, ACCENT_MODES, ACCENT_STATUSES, valid_accent_colors


DEFAULTS = {"installed": True, "disk": True, "required": True, "download": True, "custom_sort": True, "style": "classic", "portrait_position": "top", "landscape_position": "right", "style_colors": {}, "advanced_colors": {}, "accent_thickness": 2, "accent_installed_mode": "dynamic", "accent_uninstalled_mode": "dynamic", "accent_colors": {}, "disk_colors": {}, "style_accent_colors": {}, "style_disk_colors": {}}


class Plugin:
    def __init__(self):
        self.settings = DEFAULTS.copy()
        self.lock = asyncio.Lock()
        self.scans = asyncio.Semaphore(2)
        self.estimator = DownloadEstimator()
        self.info_lock = asyncio.Lock()
        self.cache_lock = asyncio.Lock()
        self.cache = SizeCache(Path(decky.DECKY_PLUGIN_RUNTIME_DIR) / "sizes.json")

    async def _main(self):
        await asyncio.to_thread(self.cache.load)
        migration = Path(decky.DECKY_PLUGIN_RUNTIME_DIR) / "download-cache-v2"
        if not migration.exists():
            stale = {key: None for key in self.cache.entries if key.startswith(("download:", "download-linux:"))}
            await asyncio.to_thread(self.cache.update, stale)
            migration.parent.mkdir(parents=True, exist_ok=True)
            migration.touch()
        path = Path(decky.DECKY_PLUGIN_SETTINGS_DIR) / "settings.json"
        try:
            saved = json.loads(path.read_text(encoding="utf-8"))
            self.settings.update({key: saved[key] for key in ("installed", "disk", "required", "download", "custom_sort") if isinstance(saved.get(key), bool)})
            if isinstance(saved.get("style"), str) and saved["style"] in STYLES:
                self.settings["style"] = saved["style"]
            if type(saved.get("accent_thickness")) is int and 1 <= saved["accent_thickness"] <= 10:
                self.settings["accent_thickness"] = saved["accent_thickness"]
            for key in ("portrait_position", "landscape_position"):
                if isinstance(saved.get(key), str) and saved[key] in PLACEMENTS:
                    self.settings[key] = saved[key]
            self.settings["style_colors"] = valid_style_colors(saved.get("style_colors"))
            advanced = saved.get("advanced_colors")
            if isinstance(advanced, dict):
                self.settings["advanced_colors"] = {style: value for style, value in advanced.items()
                                                    if style in STYLES and type(value) is bool}
            if saved.get("style") == "solid" and "classic" not in self.settings["style_colors"]:
                old_colors = saved.get("style_colors")
                old_colors = old_colors.get("solid", {}) if isinstance(old_colors, dict) else {}
                solid = valid_style_colors({"classic": old_colors}).get("classic", {})
                self.settings["style_colors"]["classic"] = {
                    "background": "hsla(0, 0%, 0%, 1)", "text": "hsla(0, 0%, 100%, 1)",
                    "accent": "hsla(45, 100%, 55%, 1)", **solid,
                }
            legacy_color_settings = "style_accent_colors" not in saved and "style_disk_colors" not in saved
            for style, colors in self.settings["style_colors"].items():
                if colors and (legacy_color_settings or style not in self.settings["advanced_colors"]):
                    self.settings["advanced_colors"][style] = True
            for key in ("accent_installed_mode", "accent_uninstalled_mode"):
                mode = saved.get(key, saved.get("accent_mode"))
                if isinstance(mode, str) and mode in ACCENT_MODES:
                    self.settings[key] = mode
            self.settings["accent_colors"] = valid_accent_colors(saved.get("accent_colors"))
            self.settings["disk_colors"] = valid_accent_colors(saved.get("disk_colors"), disk=True)
            if legacy_color_settings and (self.settings["accent_colors"] or self.settings["disk_colors"]):
                for style in STYLES:
                    self.settings["advanced_colors"][style] = True
            for field, legacy, disk in (("style_accent_colors", "accent_colors", False), ("style_disk_colors", "disk_colors", True)):
                value = saved.get(field)
                if isinstance(value, dict):
                    self.settings[field] = {style: valid_accent_colors(colors, disk=disk) for style, colors in value.items() if style in STYLES}
                elif self.settings[legacy]:
                    self.settings[field] = {style: self.settings[legacy].copy() for style in STYLES}
        except (OSError, ValueError, AttributeError):
            pass

    async def get_settings(self):
        return self.settings.copy()

    async def set_setting(self, key: str, value):
        if not ((key == "accent_thickness" and type(value) is int and 1 <= value <= 10) or (key in ("installed", "disk", "required", "download", "custom_sort") and type(value) is bool) or (key == "style" and isinstance(value, str) and value in STYLES) or (key in ("accent_installed_mode", "accent_uninstalled_mode") and isinstance(value, str) and value in ACCENT_MODES) or (key in ("portrait_position", "landscape_position") and isinstance(value, str) and value in PLACEMENTS)):
            raise ValueError("Invalid setting")
        async with self.lock:
            return self._save_settings({**self.settings, key: value})

    async def set_advanced_colors(self, style: str, enabled: bool):
        if not isinstance(style, str) or style not in STYLES or type(enabled) is not bool:
            raise ValueError("Invalid advanced color setting")
        async with self.lock:
            advanced = {**self.settings["advanced_colors"], style: enabled}
            return self._save_settings({**self.settings, "advanced_colors": advanced})

    async def set_style_color(self, style: str, role: str, color: str):
        if style not in STYLES or role not in ROLES or not valid_color(color):
            raise ValueError("Invalid style color")
        async with self.lock:
            colors = {**self.settings["style_colors"]}
            colors[style] = {**colors.get(style, {}), role: color}
            advanced = {**self.settings["advanced_colors"], style: True}
            return self._save_settings({**self.settings, "style_colors": colors, "advanced_colors": advanced})

    async def set_accent_color(self, style: str, status: str, key: str, color: str):
        if style not in STYLES or not valid_color(color) or not isinstance(key, str) or not key or len(key) > 1024 or not (status == "disk" or (status in ACCENT_STATUSES and key == status)):
            raise ValueError("Invalid accent color")
        field = "style_disk_colors" if status == "disk" else "style_accent_colors"
        async with self.lock:
            colors = {**self.settings[field]}
            colors[style] = {**colors.get(style, {}), key: color}
            advanced = {**self.settings["advanced_colors"], style: True}
            return self._save_settings({**self.settings, field: colors, "advanced_colors": advanced})

    async def reset_style_colors(self, style: str):
        if style not in STYLES:
            raise ValueError("Invalid style")
        async with self.lock:
            colors = {**self.settings["style_colors"]}
            colors.pop(style, None)
            advanced = {**self.settings["advanced_colors"], style: True}
            accents = {**self.settings["style_accent_colors"]}
            disks = {**self.settings["style_disk_colors"]}
            accents.pop(style, None)
            disks.pop(style, None)
            return self._save_settings({**self.settings, "style_colors": colors, "advanced_colors": advanced,
                                        "style_accent_colors": accents, "style_disk_colors": disks})

    def _save_settings(self, settings):
        path = Path(decky.DECKY_PLUGIN_SETTINGS_DIR) / "settings.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        temporary = path.with_suffix(".tmp")
        temporary.write_text(json.dumps(settings), encoding="utf-8")
        os.replace(temporary, path)
        self.settings = settings
        return self.settings.copy()

    async def get_installed_size(self, app_id: int):
        async with self.scans:
            root = Path.home() / ".local/share/Steam"
            return await asyncio.to_thread(installed_size, app_id, root)

    async def get_library_disks(self):
        return await asyncio.to_thread(library_disks, Path.home() / ".local/share/Steam")

    async def get_estimate(self, app_id: int, platform: str, required: int | None = None):
        async with self.info_lock:
            root = Path.home() / ".local/share/Steam/appcache"
            return await asyncio.to_thread(self.estimator.get, root, app_id, platform, required)

    async def get_size_cache(self):
        async with self.cache_lock:
            return self.cache.entries.copy()

    async def clear_size_cache(self):
        async with self.cache_lock:
            await asyncio.to_thread(self.cache.clear)

    async def put_size_cache(self, entries: dict):
        async with self.cache_lock:
            await asyncio.to_thread(self.cache.update, entries)
