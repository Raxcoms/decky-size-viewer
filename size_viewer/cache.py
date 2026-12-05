"""Persist the last successful size measurements."""

import json
import os
import re
from pathlib import Path


KEY = re.compile(r"^(installed|download|download-linux|required):([1-9][0-9]{0,9})$")


def valid_entry(key, value):
    if not isinstance(key, str) or not KEY.fullmatch(key) or int(key.split(":")[1]) >= 2**32:
        return False
    kind = key.split(":")[0]
    if kind == "required":
        return type(value) is int and 0 < value < 2**53
    if not isinstance(value, dict):
        return False
    if kind.startswith("download"):
        return type(value.get("download")) is int and 0 < value["download"] < 2**53
    return (type(value.get("bytes")) is int and 0 <= value["bytes"] < 2**53
            and (value.get("library") is None or isinstance(value.get("library"), str))
            and type(value.get("incomplete")) is bool)


class SizeCache:
    def __init__(self, path: Path):
        self.path = path
        self.entries = {}

    def load(self):
        try:
            if self.path.stat().st_size > 8 * 1024 * 1024:
                return
            data = json.loads(self.path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                self.entries = {k: v for k, v in data.items() if valid_entry(k, v)}
        except (OSError, ValueError):
            pass

    def update(self, entries):
        if not isinstance(entries, dict):
            raise ValueError("Invalid cache entries")
        valid = {k: v for k, v in entries.items() if valid_entry(k, v) or (v is None and isinstance(k, str) and KEY.fullmatch(k) and int(k.split(":")[1]) < 2**32)}
        if not valid:
            return
        updated = {**self.entries}
        for key, value in valid.items():
            if value is None:
                updated.pop(key, None)
            else:
                updated[key] = value
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temp = self.path.with_suffix(".tmp")
        temp.write_text(json.dumps(updated, separators=(",", ":")), encoding="utf-8")
        os.replace(temp, self.path)
        self.entries = updated

    def clear(self):
        self.path.unlink(missing_ok=True)
        self.entries = {}
