"""Read installed Steam library sizes without changing game files."""

import os
import re
import subprocess
from pathlib import Path


_PAIR = re.compile(r'"((?:\\.|[^"\\])*)"\s*"((?:\\.|[^"\\])*)"')


def _values(path: Path, key: str) -> list[str]:
    try:
        content = path.read_text(encoding="utf-8-sig")
    except (OSError, UnicodeError):
        return []
    return [value.replace('\\\\', '\\').replace('\\"', '"')
            for name, value in _PAIR.findall(content) if name.casefold() == key.casefold()]


def library_paths(steam_root: Path) -> list[Path]:
    paths = [steam_root]
    for value in _values(steam_root / "steamapps/libraryfolders.vdf", "path"):
        path = Path(value)
        if path.is_absolute() and path not in paths:
            paths.append(path)
    return paths


def directory_size(path: Path) -> int | None:
    if not path.is_dir():
        return None
    try:
        result = subprocess.run(
            ["du", "-s", "-B1", "--", str(path)], capture_output=True,
            text=True, timeout=120, check=True,
        )
        return int(result.stdout.split()[0])
    except (OSError, subprocess.SubprocessError, ValueError, IndexError):
        return None


def installed_size(app_id: int, steam_root: Path) -> dict | None:
    if not isinstance(app_id, int) or isinstance(app_id, bool) or not 0 < app_id < 2**32:
        return None
    libraries = library_paths(steam_root)
    for library in libraries:
        steamapps = library / "steamapps"
        names = _values(steamapps / f"appmanifest_{app_id}.acf", "installdir")
        if not names or Path(names[0]).name != names[0] or names[0] in {"", ".", ".."}:
            continue
        game = steamapps / "common" / names[0]
        game_size = directory_size(game)
        if game_size is None:
            continue
        total = game_size
        incomplete = False
        for root in libraries:
            for kind in ("compatdata", "shadercache"):
                path = root / "steamapps" / kind / str(app_id)
                if path.exists():
                    size = directory_size(path)
                    if size is None:
                        incomplete = True
                    else:
                        total += size
        return {"bytes": total, "library": str(library), "incomplete": incomplete}
    return None
