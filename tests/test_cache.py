import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from size_viewer.cache import SizeCache


class SizeCacheTests(unittest.TestCase):
    def test_clear_removes_persisted_and_in_memory_values(self):
        with tempfile.TemporaryDirectory() as temp:
            cache = SizeCache(Path(temp) / "sizes.json")
            cache.update({"required:42": 123})
            cache.clear()
            self.assertEqual(cache.entries, {})
            self.assertFalse(cache.path.exists())

    def test_persists_valid_entries_and_ignores_invalid_updates(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "sizes.json"
            cache = SizeCache(path)
            cache.update({"required:42": 123, "download:42": {"download": 45},
                          "installed:42": {"bytes": 67, "library": None, "incomplete": True}})
            cache.update({"required:42": False, "download:42": {"download": -1}, "bad": 42})
            loaded = SizeCache(path)
            loaded.load()
            self.assertEqual(loaded.entries, {"required:42": 123, "download:42": {"download": 45},
                                             "installed:42": {"bytes": 67, "library": None, "incomplete": True}})

    def test_removes_entries_that_are_no_longer_available(self):
        with tempfile.TemporaryDirectory() as temp:
            cache = SizeCache(Path(temp) / "sizes.json")
            cache.update({"installed:42": {"bytes": 20, "library": None, "incomplete": True}})
            cache.update({"installed:42": None})
            restored = SizeCache(cache.path)
            restored.load()
            self.assertNotIn("installed:42", restored.entries)

    def test_failed_write_keeps_existing_values(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "sizes.json"
            cache = SizeCache(path)
            cache.update({"required:42": 123})
            with patch("size_viewer.cache.os.replace", side_effect=OSError("disk error")):
                with self.assertRaises(OSError):
                    cache.update({"required:42": 456})
            self.assertEqual(cache.entries["required:42"], 123)
            self.assertEqual(json.loads(path.read_text())["required:42"], 123)

    def test_invalid_cache_is_ignored(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "sizes.json"
            path.write_text("not json")
            cache = SizeCache(path)
            cache.load()
            self.assertEqual(cache.entries, {})


if __name__ == "__main__":
    unittest.main()
