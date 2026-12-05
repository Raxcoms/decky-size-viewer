import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from size_viewer.storage import installed_size, library_disks, library_paths


class StorageTests(unittest.TestCase):
    def test_libraries_on_same_filesystem_share_a_disk(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "steam"
            other = Path(temp) / "other"
            (root / "steamapps").mkdir(parents=True)
            other.mkdir()
            (root / "steamapps/libraryfolders.vdf").write_text(f'"path" "{other.as_posix()}"')
            disks = library_disks(root)
            self.assertEqual(disks[str(root)], disks[str(other)])

    def test_sizes_include_caches_in_other_libraries(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "steam"
            other = Path(temp) / "external"
            (root / "steamapps").mkdir(parents=True)
            (other / "steamapps/common/Game").mkdir(parents=True)
            (root / "steamapps/compatdata/42").mkdir(parents=True)
            (other / "steamapps/shadercache/42").mkdir(parents=True)
            (root / "steamapps/libraryfolders.vdf").write_text(f'"path" "{other.as_posix()}"')
            (other / "steamapps/appmanifest_42.acf").write_text('"installdir" "Game"')
            with patch("size_viewer.storage.directory_size", return_value=100):
                result = installed_size(42, root)
            self.assertEqual(result, {"bytes": 300, "library": str(other), "incomplete": False})

    def test_rejects_invalid_manifest_directory(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "steamapps").mkdir()
            (root / "steamapps/appmanifest_42.acf").write_text('"installdir" "../outside"')
            self.assertIsNone(installed_size(42, root))
            self.assertIsNone(installed_size(-1, root))
            self.assertEqual(library_paths(root), [root])

    def test_shortcut_reports_only_known_steam_data(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "steamapps/compatdata/42").mkdir(parents=True)
            with patch("size_viewer.storage.directory_size", return_value=123):
                result = installed_size(42, root)
            self.assertEqual(result, {"bytes": 123, "library": None, "incomplete": True})

    def test_reports_incomplete_cache_scan(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "steamapps/common/Game").mkdir(parents=True)
            (root / "steamapps/compatdata/42").mkdir(parents=True)
            (root / "steamapps/appmanifest_42.acf").write_text('"installdir" "Game"')
            with patch("size_viewer.storage.directory_size", side_effect=[100, None]):
                result = installed_size(42, root)
            self.assertTrue(result["incomplete"])


if __name__ == "__main__":
    unittest.main()
