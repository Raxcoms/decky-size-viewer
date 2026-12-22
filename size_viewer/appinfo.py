"""Read app metadata and licenses from Steam's local appcache."""

import struct
from pathlib import Path

from size_viewer.binary_vdf import read_object

LEGACY_MAGIC = 0x07564429
SHARD_MAGIC = 0x0756442A
PACKAGE_MAGIC = 0x06565528
SHARD_HEADER = struct.Struct("<9IQ")
SHARD_ENTRY = struct.Struct("<4I")
HASH_SIZE = 20
LEGACY_ENTRY_SIZE = 68
PACKAGE_ENTRY_SIZE = 36
LAST_PACKAGE = 0xFFFFFFFF


class AppInfoFile:
    """One appinfo file. Apps are decoded only when requested."""

    def __init__(self, data: bytes):
        self._data = data
        self.apps = {}
        magic = struct.unpack_from("<I", data)[0]
        if magic == SHARD_MAGIC:
            self._index_shard()
        elif magic == LEGACY_MAGIC:
            self._index_legacy()
        else:
            raise ValueError("Unsupported appinfo cache")

    def _index_shard(self):
        data = self._data
        _, _, _, _, count, index_size, key_count, keys_size, body_size, _ = SHARD_HEADER.unpack_from(data)
        keys = SHARD_HEADER.size + index_size
        body = keys + keys_size
        if body + body_size != len(data):
            raise ValueError("Incomplete appinfo shard")
        self._keys = self._read_keys(keys, key_count, body)
        pos = SHARD_HEADER.size
        for _ in range(count):
            app_id, offset, length, extra_size = SHARD_ENTRY.unpack_from(data, pos)
            pos += SHARD_ENTRY.size + extra_size
            end = body + offset + length
            if pos > keys or end > len(data):
                raise ValueError("Invalid appinfo index")
            self.apps[app_id] = (body + offset + HASH_SIZE, end)

    def _index_legacy(self):
        data = self._data
        keys = struct.unpack_from("<Q", data, 8)[0]
        if not 16 <= keys < len(data):
            raise ValueError("Invalid appinfo cache")
        self._keys = self._read_keys(keys + 4, struct.unpack_from("<I", data, keys)[0], len(data))
        pos = 16
        while pos + 8 <= keys:
            app_id, length = struct.unpack_from("<II", data, pos)
            end = pos + 8 + length
            if app_id == 0 or end > keys:
                break
            self.apps[app_id] = (pos + LEGACY_ENTRY_SIZE, end)
            pos = end

    def _read_keys(self, pos: int, count: int, limit: int) -> list[str]:
        keys = self._data[pos:limit].split(b"\0", count)
        if len(keys) <= count:
            raise ValueError("Invalid appinfo keys")
        return [key.decode("utf-8", errors="replace") for key in keys[:count]]

    def _read_key(self, data: bytes, pos: int, _limit: int) -> tuple[str, int]:
        return self._keys[struct.unpack_from("<I", data, pos)[0]], pos + 4

    def read(self, app_id: int) -> dict:
        start, end = self.apps[app_id]
        return read_object(self._data, start, end, self._read_key)[0]["appinfo"]


class Licenses:
    """Apps and depots granted by the packages in Steam's package cache."""

    def __init__(self, data: bytes):
        self.apps = set()
        self.depots = set()
        if struct.unpack_from("<I", data)[0] != PACKAGE_MAGIC:
            raise ValueError("Unsupported package cache")
        pos = 8
        while struct.unpack_from("<I", data, pos)[0] != LAST_PACKAGE:
            root, pos = read_object(data, pos + PACKAGE_ENTRY_SIZE, len(data))
            for package in root.values():
                if isinstance(package, dict):
                    self.apps.update(package.get("appids", {}).values())
                    self.depots.update(package.get("depotids", {}).values())


class AppCache:
    """Keep parsed appcache files until Steam changes them."""

    def __init__(self):
        self._files = {}
        self._index = {}
        self.licenses = None

    def refresh(self, root: Path):
        # Newer Steam clients split appinfo.vdf into shards.
        paths = sorted((root / "appinfo").glob("appinfo_*.vdf")) or [root / "appinfo.vdf"]
        packages = root / "packageinfo.vdf"
        previous = self._files
        self._files = {path: self._load(path, AppInfoFile, previous.get(path)) for path in paths}
        self._files[packages] = self._load(packages, Licenses, previous.get(packages))
        self.licenses = self._files[packages][1]
        if self._files != previous:
            self._index = {app_id: file for path in paths if (file := self._files[path][1]) for app_id in file.apps}
        if not self._index:
            raise OSError("Steam app metadata is unavailable")

    @staticmethod
    def _load(path: Path, reader, cached):
        stamp, value = cached or (None, None)
        try:
            stat = path.stat()
            current = (stat.st_mtime_ns, stat.st_size)
            if current != stamp:
                value = reader(path.read_bytes())
                stamp = current
        except (OSError, ValueError, AttributeError, IndexError, struct.error):
            # Steam may be rewriting this file, so keep the last good copy.
            pass
        return stamp, value

    def app(self, app_id: int) -> dict:
        file = self._index.get(app_id)
        return file.read(app_id) if file else {}
