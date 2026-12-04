"""Validate saved appearance settings."""

import re

STYLES = {"classic", "glass", "text", "solid"}
PLACEMENTS = {"top", "bottom", "left", "right"}
ROLES = {"background", "text", "accent"}
COLOR = re.compile(r"^hsla\((\d+(?:\.\d+)?), (\d+(?:\.\d+)?)%, (\d+(?:\.\d+)?)%, (\d+(?:\.\d+)?)\)$")


def valid_color(value):
    if not isinstance(value, str):
        return False
    match = COLOR.fullmatch(value)
    return bool(match and all(0 <= float(v) <= limit for v, limit in zip(match.groups(), (360, 100, 100, 1))))


def valid_style_colors(value):
    if not isinstance(value, dict):
        return {}
    return {style: {role: color for role, color in roles.items() if role in ROLES and valid_color(color)}
            for style, roles in value.items() if style in STYLES and isinstance(roles, dict)}

ACCENT_MODES = {"dynamic", "solid", "hidden"}
ACCENT_STATUSES = {"installable", "unavailable", "unknown"}


def valid_accent_colors(value, disk=False):
    if not isinstance(value, dict):
        return {}
    return {key: color for key, color in value.items()
            if isinstance(key, str) and key and len(key) <= 1024
            and (disk or key in ACCENT_STATUSES) and valid_color(color)}
