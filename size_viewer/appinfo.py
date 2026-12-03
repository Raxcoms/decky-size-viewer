"""Read public depot sizes from Steam's local appinfo cache."""

import struct
from pathlib import Path


class AppInfo:
    def __init__(self):
        self._stamp = None
        self._apps = {}

    def get(self, path: Path, app_id: int, platform: str) -> dict | None:
        if platform not in {"windows", "linux"} or not 0 < app_id < 2**31:
            return None
        try:
            stat = path.stat()
            stamp = (str(path), stat.st_mtime_ns, stat.st_size)
            if stamp != self._stamp:
                self._apps = self._read(path.read_bytes())
                self._stamp = stamp
            depots = self._apps.get(app_id, {}).get("depots", {})
            download = final = 0
            count = 0
            for key, depot in depots.items():
                if not key.isdecimal() or not isinstance(depot, dict):
                    continue
                if any(field in depot for field in ("dlcappid", "depotfromapp", "sharedinstall")):
                    continue
                config = depot.get("config", {})
                systems = str(config.get("oslist", "")).lower().split(",")
                language = str(config.get("language", "")).lower()
                if systems != [""] and platform not in systems:
                    continue
                if language and language != "english":
                    continue
                manifest = depot.get("manifests", {}).get("public", {})
                if not isinstance(manifest, dict):
                    continue
                size = int(manifest.get("size", 0))
                compressed = int(manifest.get("download", 0))
                if size <= 0 or compressed <= 0:
                    continue
                final += size
                download += compressed
                count += 1
            return {"download": download, "final": final} if count else None
        except (OSError, ValueError, TypeError, AttributeError, struct.error, IndexError, KeyError, RecursionError):
            return None

    @staticmethod
    def _read(data: bytes) -> dict:
        magic, _, table_offset = struct.unpack_from("<IIQ", data)
        if magic != 0x07564429 or not 16 <= table_offset < len(data):
            raise ValueError("Unsupported appinfo cache")
        count = struct.unpack_from("<I", data, table_offset)[0]
        if count > 1000000:
            raise ValueError("Invalid string table")
        table = []
        pos = table_offset + 4
        for _ in range(count):
            end = data.index(b"\0", pos)
            table.append(data[pos:end].decode("utf-8", errors="replace"))
            pos = end + 1

        def node(pos, depth=0):
            if depth > 32 or pos + 5 > table_offset:
                raise ValueError("Invalid appinfo node")
            kind = data[pos]
            key = table[struct.unpack_from("<I", data, pos + 1)[0]]
            pos += 5
            if kind == 0:
                value = {}
                while pos < table_offset and data[pos] != 8:
                    child_key, child, pos = node(pos, depth + 1)
                    value[child_key] = child
                if pos >= table_offset:
                    raise ValueError("Missing appinfo terminator")
                pos += 1
            elif kind == 1:
                end = data.index(b"\0", pos, table_offset)
                value = data[pos:end].decode("utf-8", errors="replace")
                pos = end + 1
            elif kind in (2, 7):
                fmt = "<I" if kind == 2 else "<Q"
                value = struct.unpack_from(fmt, data, pos)[0]
                pos += struct.calcsize(fmt)
            else:
                raise ValueError("Unsupported appinfo type")
            return key, value, pos

        apps = {}
        pos = 16
        while pos + 73 < table_offset:
            app_id, length = struct.unpack_from("<II", data, pos)
            if app_id == 0:
                break
            next_pos = pos + 8 + length
            if length < 65 or next_pos > table_offset:
                break
            try:
                key, root, end = node(pos + 68)
                if end <= next_pos and key == "appinfo" and int(root.get("appid", 0)) == app_id:
                    apps[app_id] = root
            except (ValueError, IndexError, struct.error, TypeError):
                pass
            pos = next_pos
        return apps
