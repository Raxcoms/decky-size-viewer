import struct
import tempfile
import unittest
from pathlib import Path

from size_viewer.appinfo import AppInfo


def cache_file(path, app_id=42):
    keys = ["appinfo", "appid", "depots", "100", "101", "config", "oslist", "manifests", "public", "size", "download"]
    def field(kind, key, payload):
        return bytes([kind]) + struct.pack("<I", keys.index(key)) + payload
    def obj(key, *children):
        return field(0, key, b"".join(children) + b"\x08")
    def string(key, value):
        return field(1, key, value.encode() + b"\0")
    def depot(key, platform, size, download):
        return obj(key, obj("config", string("oslist", platform)), obj("manifests", obj("public", string("size", str(size)), string("download", str(download)))))
    root = obj("appinfo", field(2, "appid", struct.pack("<I", app_id)), obj("depots", depot("100", "windows", 1000, 500), depot("101", "linux", 2000, 700)))
    record = struct.pack("<II", app_id, len(root) + 60) + bytes(60) + root
    table = struct.pack("<I", len(keys)) + b"".join(key.encode() + b"\0" for key in keys)
    path.write_bytes(struct.pack("<IIQ", 0x07564429, 1, 16 + len(record) + 4) + record + bytes(4) + table)


class AppInfoTests(unittest.TestCase):
    def test_selects_platform_depots(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "appinfo.vdf"
            cache_file(path)
            cache = AppInfo()
            self.assertEqual(cache.get(path, 42, "windows"), {"download": 500})
            self.assertEqual(cache.get(path, 42, "linux"), {"download": 700})
            self.assertIsNone(cache.get(path, 43, "linux"))

    def test_bad_or_missing_cache_is_unavailable(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "appinfo.vdf"
            cache = AppInfo()
            self.assertIsNone(cache.get(path, 42, "linux"))

    def test_rejects_manifest_download_larger_than_install_size(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "appinfo.vdf"
            cache_file(path)
            cache = AppInfo()
            self.assertEqual(cache.get(path, 42, "windows"), {"download": 500})
            cache._apps[42]["depots"]["100"]["manifests"]["public"]["download"] = "50000"
            self.assertIsNone(cache.get(path, 42, "windows"))
            path.write_bytes(b"broken")
            self.assertIsNone(cache.get(path, 42, "linux"))


if __name__ == "__main__":
    unittest.main()
