"""Estimate download sizes from Steam's depot metadata."""

import struct
from pathlib import Path

from size_viewer.appinfo import AppCache

PLATFORMS = ("windows", "linux", "android")
# Depots that Steam only installs on specific devices or on request.
SKIPPED_CONFIG = ("lowviolence", "steamdeck", "optionaldlc")
# Incompressible files can be slightly larger to download than to install.
MAX_DOWNLOAD_RATIO = 1.1
MIN_COVERAGE = 0.5


def enabled(value) -> bool:
    return str(value or "0") != "0"


def public_size(depot: dict) -> tuple[int, int]:
    manifest = depot.get("manifests", {}).get("public", {})
    if not isinstance(manifest, dict):
        return 0, 0
    return int(manifest.get("size", 0)), int(manifest.get("download", 0))


def install_size(sizes: list[tuple[int, int]]) -> int:
    return sum(size for size, _ in sizes)


class DownloadEstimator:
    def __init__(self):
        self._cache = AppCache()

    def get(self, root: Path, app_id: int, platform: str, required: int | None = None) -> dict | None:
        """Raise OSError when Steam's metadata cannot be read at all."""
        if platform not in PLATFORMS or not 0 < app_id < 2**31:
            return None
        self._cache.refresh(root)
        try:
            app = self._cache.app(app_id)
            if not required:
                return self._estimate(self._sizes(app, platform))
            # Steam can pick another platform through a compatibility tool, so match its install size.
            candidates = [sizes for name in PLATFORMS if (sizes := self._sizes(app, name))]
            if not candidates:
                return None
            return self._estimate(min(candidates, key=lambda sizes: abs(install_size(sizes) - required)), required)
        except (ValueError, TypeError, AttributeError, struct.error, IndexError, KeyError):
            return None

    @staticmethod
    def _estimate(sizes: list[tuple[int, int]], required: int | None = None) -> dict | None:
        valid = [(size, download) for size, download in sizes if 0 < download <= size * MAX_DOWNLOAD_RATIO]
        covered = install_size(valid)
        if not covered or covered < install_size(sizes) * (MIN_COVERAGE if required else 1):
            return None
        download = sum(download for _, download in valid)
        return {"download": max(1, round(download * required / covered)) if required else download}

    def _sizes(self, app: dict, platform: str) -> list[tuple[int, int]]:
        depots = self._depots(app, platform)
        licenses = self._cache.licenses
        if licenses and enabled(app.get("depots", {}).get("hasdepotsindlc")):
            for value in str(app.get("extended", {}).get("listofdlc", "")).split(","):
                if value.strip().isdecimal() and int(value) in licenses.apps:
                    depots = {**self._depots(self._cache.app(int(value)), platform), **depots}
        return [size for depot in depots.values() if (size := public_size(depot))[0] > 0]

    def _depots(self, app: dict, platform: str) -> dict[str, dict]:
        depots = {key: depot for key, depot in app.get("depots", {}).items()
                  if key.isdecimal() and isinstance(depot, dict) and self._included(key, depot, platform)}
        if any(str(depot.get("config", {}).get("osarch")) == "64" for depot in depots.values()):
            depots = {key: depot for key, depot in depots.items() if str(depot.get("config", {}).get("osarch")) != "32"}
        return {key: self._source(key, depot) for key, depot in depots.items()}

    def _included(self, key: str, depot: dict, platform: str) -> bool:
        config = depot.get("config", {})
        systems = str(config.get("oslist", "")).lower()
        if systems and platform not in systems.split(","):
            return False
        if str(config.get("language", "")).lower() not in ("", "english"):
            return False
        if str(config.get("realm", "")).lower() not in ("", "steamglobal"):
            return False
        # Shared redistributables are downloaded by another app.
        if str(depot.get("sharedinstall")) == "1" or enabled(depot.get("optional")):
            return False
        if any(enabled(config.get(field)) for field in SKIPPED_CONFIG):
            return False
        licenses = self._cache.licenses
        if "dlcappid" in depot:
            return bool(licenses) and int(depot["dlcappid"]) in licenses.apps
        return not licenses or int(key) in licenses.depots

    def _source(self, key: str, depot: dict) -> dict:
        if "depotfromapp" not in depot:
            return depot
        source = self._cache.app(int(depot["depotfromapp"])).get("depots", {}).get(key, {})
        return source if isinstance(source, dict) else {}
