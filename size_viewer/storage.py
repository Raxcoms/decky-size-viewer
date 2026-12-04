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
    resolved = {steam_root.resolve()}
    for value in _values(steam_root / "steamapps/libraryfolders.vdf", "path"):
        path = Path(value)
        if path.is_absolute() and path.resolve() not in resolved:
            paths.append(path)
            resolved.add(path.resolve())
    return paths


def library_disks(steam_root: Path) -> dict[str, str]:
    devices = {}
    for path in library_paths(steam_root):
        try:
            if path.is_dir():
                devices[str(path)] = path.stat().st_dev
        except OSError:
            continue
    representatives = {}
    for path, device in devices.items():
        representatives[device] = min(path, representatives.get(device, path))
    return {path: representatives[device] for path, device in devices.items()}


def directory_size(path: Path) -> int | None:
    if not path.is_dir():
        return None
    try:
        result = subprocess.run(
            ["du", "-s", "-B1", "-D", "--", str(path)], capture_output=True,
            text=True, timeout=120, check=True,
        )
        return int(result.stdout.split()[0])
    except (OSError, subprocess.SubprocessError, ValueError, IndexError):
        return None


def installed_size(app_id: int, steam_root: Path) -> dict | None:
    if not isinstance(app_id, int) or isinstance(app_id, bool) or not 0 < app_id < 2**32:
        return None
    libraries = library_paths(steam_root)
    game_size = None
    game_library = None
    for library in libraries:
        steamapps = library / "steamapps"
        names = _values(steamapps / f"appmanifest_{app_id}.acf", "installdir")
        if not names or Path(names[0]).name != names[0] or names[0] in {"", ".", ".."}:
            continue
        game_size = directory_size(steamapps / "common" / names[0])
        if game_size is not None:
            game_library = str(library)
            break
    total = game_size or 0
    incomplete = game_size is None
    found = game_size is not None
    for root in libraries:
        for kind in ("compatdata", "shadercache", "workshop/content"):
            path = root / "steamapps" / kind / str(app_id)
            if path.exists():
                found = True
                size = directory_size(path)
                if size is None:
                    incomplete = True
                else:
                    total += size
    if not found or (game_size is None and total == 0):
        return None
    return {"bytes": total, "library": game_library, "incomplete": incomplete}
