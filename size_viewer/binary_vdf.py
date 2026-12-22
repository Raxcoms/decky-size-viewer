"""Read Steam's binary key-value format."""

import struct
from collections.abc import Callable

OBJECT, STRING, INT32, UINT64, END = 0, 1, 2, 7, 8
MAX_DEPTH = 32


def read_string(data: bytes, pos: int, limit: int) -> tuple[str, int]:
    end = data.index(b"\0", pos, limit)
    return data[pos:end].decode("utf-8", errors="replace"), end + 1


def read_object(data: bytes, pos: int, limit: int, read_key: Callable = read_string, depth: int = 0) -> tuple[dict, int]:
    if depth > MAX_DEPTH:
        raise ValueError("Binary VDF is nested too deeply")
    result = {}
    while pos < limit:
        kind = data[pos]
        pos += 1
        if kind == END:
            return result, pos
        key, pos = read_key(data, pos, limit)
        if kind == OBJECT:
            value, pos = read_object(data, pos, limit, read_key, depth + 1)
        elif kind == STRING:
            value, pos = read_string(data, pos, limit)
        elif kind in (INT32, UINT64):
            fmt = "<I" if kind == INT32 else "<Q"
            value = struct.unpack_from(fmt, data, pos)[0]
            pos += struct.calcsize(fmt)
        else:
            raise ValueError("Unsupported binary VDF type")
        result[key] = value
    raise ValueError("Missing binary VDF terminator")
