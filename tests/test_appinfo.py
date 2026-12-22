import os
import struct
import tempfile
import unittest
from pathlib import Path

from size_viewer.appinfo import AppCache
from size_viewer.estimate import DownloadEstimator


def encode(value, key):
    data = b""
    for name, item in value.items():
        if isinstance(item, dict):
            data += b"\0" + key(name) + encode(item, key) + b"\x08"
        elif isinstance(item, int):
            data += b"\x02" + key(name) + struct.pack("<I", item)
        else:
            data += b"\x01" + key(name) + item.encode() + b"\0"
    return data


def encode_apps(apps):
    keys = []

    def key(name):
        if name not in keys:
            keys.append(name)
        return struct.pack("<I", keys.index(name))

    bodies = {app_id: encode({"appinfo": {"appid": app_id, **app}}, key) + b"\x08" for app_id, app in apps.items()}
    return bodies, len(keys), b"".join(name.encode() + b"\0" for name in keys)


def write_shard(root, name, apps, extra_size=64):
    bodies, key_count, keys = encode_apps(apps)
    index = body = b""
    for app_id, data in bodies.items():
        index += struct.pack("<4I", app_id, len(body), len(data) + 20, extra_size) + bytes(extra_size)
        body += bytes(20) + data
    header = struct.pack("<9IQ", 0x0756442A, 1, 0, 256, len(apps), len(index), key_count, len(keys), len(body), 0)
    path = root / "appinfo" / name
    path.parent.mkdir(exist_ok=True)
    path.write_bytes(header + index + keys + body)
    return path


def write_legacy(root, apps):
    bodies, key_count, keys = encode_apps(apps)
    records = b"".join(struct.pack("<II", app_id, len(data) + 60) + bytes(60) + data for app_id, data in bodies.items()) + bytes(4)
    header = struct.pack("<IIQ", 0x07564429, 1, 16 + len(records))
    (root / "appinfo.vdf").write_bytes(header + records + struct.pack("<I", key_count) + keys)


def write_licenses(root, apps, depots):
    def key(name):
        return name.encode() + b"\0"

    def numbered(values):
        return {str(index): value for index, value in enumerate(values)}

    package = encode({"7": {"packageid": 7, "appids": numbered(apps), "depotids": numbered(depots)}}, key) + b"\x08"
    (root / "packageinfo.vdf").write_bytes(struct.pack("<II", 0x06565528, 1) + struct.pack("<I", 7) + bytes(32) + package + b"\xff" * 4)


def depot(size, download, config=None, **fields):
    return {"config": config or {}, "manifests": {"public": {"size": str(size), "download": str(download)}}, **fields}


class AppInfoTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.estimator = DownloadEstimator()

    def estimate(self, app_id, platform="windows", required=None):
        result = self.estimator.get(self.root, app_id, platform, required)
        return result and result["download"]

    def test_reads_shards_and_legacy_files(self):
        apps = {42: {"depots": {"100": depot(1000, 500, {"oslist": "windows"}), "101": depot(2000, 700, {"oslist": "linux"})}}}
        write_legacy(self.root, apps)
        self.assertEqual(self.estimate(42), 500)
        self.assertEqual(self.estimate(42, "linux"), 700)
        write_shard(self.root, "appinfo_00.vdf", {42: {"depots": {"100": depot(1000, 600)}}})
        write_shard(self.root, "appinfo_01.vdf", {43: {"depots": {"200": depot(1000, 800)}}}, extra_size=68)
        self.assertEqual(self.estimate(42), 600)
        self.assertEqual(self.estimate(43), 800)
        self.assertIsNone(self.estimate(44))

    def test_missing_or_unsupported_metadata_is_an_error(self):
        with self.assertRaises(OSError):
            self.estimate(42)
        (self.root / "appinfo.vdf").write_bytes(b"unsupported")
        with self.assertRaises(OSError):
            self.estimate(42)

    def test_keeps_the_last_good_shard_while_steam_rewrites_it(self):
        path = write_shard(self.root, "appinfo_00.vdf", {42: {"depots": {"100": depot(1000, 500)}}})
        cache = AppCache()
        cache.refresh(self.root)
        path.write_bytes(path.read_bytes()[:-5])
        cache.refresh(self.root)
        self.assertIn("100", cache.app(42)["depots"])
        write_shard(self.root, "appinfo_00.vdf", {42: {"depots": {"999": depot(1000, 500)}}})
        os.utime(path, ns=(1, 1))
        cache.refresh(self.root)
        self.assertIn("999", cache.app(42)["depots"])

    def test_uses_licensed_depots_and_owned_dlc(self):
        write_shard(self.root, "appinfo_00.vdf", {
            42: {"extended": {"listofdlc": "50,51"}, "depots": {
                "hasdepotsindlc": "1", "100": depot(1000, 500), "101": depot(1000, 501),
                "102": depot(400, 200, dlcappid="60"), "103": depot(400, 200, dlcappid="61"),
                "104": depot(0, 0, depotfromapp="70"), "105": depot(300, 100, depotfromapp="70", sharedinstall="1"),
            }},
            50: {"depots": {"500": depot(80, 40)}}, 51: {"depots": {"510": depot(80, 40)}},
            70: {"depots": {"104": depot(20, 10)}},
        })
        write_licenses(self.root, [42, 50, 60], [100, 104, 500])
        self.assertEqual(self.estimate(42), 750)

    def test_skips_depots_for_other_devices_languages_and_regions(self):
        configs = [{"language": "french"}, {"realm": "steamchina"}, {"steamdeck": "1"}, {"lowviolence": "1"},
                   {"optionaldlc": "9"}, {"osarch": "32"}, {"oslist": "macos"}]
        depots = {str(200 + index): depot(1000, 500, config) for index, config in enumerate(configs)}
        depots["100"] = depot(1000, 400, {"osarch": "64", "language": "english"})
        depots["300"] = depot(1000, 500, optional="1")
        write_shard(self.root, "appinfo_00.vdf", {42: {"depots": depots}})
        self.assertEqual(self.estimate(42), 400)

    def test_matches_the_platform_steam_would_install(self):
        write_shard(self.root, "appinfo_00.vdf", {42: {"depots": {
            "100": depot(5000, 4000, {"oslist": "windows"}), "101": depot(3000, 1000, {"oslist": "linux"}),
            "102": depot(800, 600, {"oslist": "android"}),
        }}, 43: {"depots": {"200": depot(5000, 4000, {"oslist": "windows"})}}})
        self.assertEqual(self.estimate(42, "linux", 5000), 4000)
        self.assertEqual(self.estimate(42, "windows", 3000), 1000)
        self.assertEqual(self.estimate(42, "windows", 800), 600)
        self.assertEqual(self.estimate(43, "windows", 5000), 4000)

    def test_scales_to_the_required_size(self):
        write_shard(self.root, "appinfo_00.vdf", {42: {"depots": {"100": depot(1000, 500), "101": depot(1000, 500)}}})
        self.assertEqual(self.estimate(42, required=1000), 500)

    def test_ignores_invalid_download_sizes(self):
        write_shard(self.root, "appinfo_00.vdf", {
            42: {"depots": {"100": depot(1000, 500), "101": depot(100, 90000)}},
            43: {"depots": {"200": depot(100, 50), "201": depot(1000, 0)}},
            44: {"depots": {"300": depot(1000, 1010)}},
        })
        self.assertEqual(self.estimate(42, required=1100), 550)
        self.assertIsNone(self.estimate(42))
        self.assertIsNone(self.estimate(43, required=1100))
        self.assertEqual(self.estimate(44), 1010)


if __name__ == "__main__":
    unittest.main()
