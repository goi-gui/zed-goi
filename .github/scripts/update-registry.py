#!/usr/bin/env python3
"""Update the goi entry in a zed-industries/extensions checkout.

Usage: update-registry.py <registry-dir> <version> <commit>
"""
import re
import sys
from pathlib import Path

SUBMODULE = "extensions/goi"
REPOSITORY = "https://github.com/goi-gui/zed-goi.git"


def section_starts(lines, pattern):
    regex = re.compile(pattern)
    found = []
    for i, line in enumerate(lines):
        match = regex.match(line)
        if match:
            found.append((i, match.group(1)))
    return found


def replace_or_insert(lines, starts, key, header, body, blank_before_insert=True):
    target = next((i for i, name in starts if name == key), None)
    if target is not None:
        end = next((i for i, _ in starts if i > target), len(lines))
        lines[target + 1:end] = body + (["\n"] if end < len(lines) else [])
        return

    index = next((i for i, name in starts if name > key), len(lines))
    block = [header, *body]
    if index >= len(lines):
        if lines and lines[-1].strip() != "":
            lines.append("\n")
        lines.extend(block)
        return

    if blank_before_insert and index > 0 and lines[index - 1].strip() != "":
        block.insert(0, "\n")
    block.append("\n")
    lines[index:index] = block


def update_dir(path, version, commit):
    toml = path / "extensions.toml"
    lines = toml.read_text().splitlines(keepends=True)
    starts = section_starts(lines, r'^\[([^"\]]+)\]\s*$')
    body = [
        'submodule = "extensions/goi"\n',
        f'version = "{version}"\n',
    ]
    replace_or_insert(lines, starts, "goi", "[goi]\n", body)
    toml.write_text("".join(lines))

    gitmodules = path / ".gitmodules"
    lines = gitmodules.read_text().splitlines(keepends=True)
    starts = section_starts(lines, r'^\[submodule "([^"]+)"\]\s*$')
    body = [
        f"\tpath = {SUBMODULE}\n",
        f"\turl = {REPOSITORY}\n",
    ]
    replace_or_insert(
        lines,
        starts,
        SUBMODULE,
        f'[submodule "{SUBMODULE}"]\n',
        body,
    )
    gitmodules.write_text("".join(lines))

    print(f"updated goi to {version} at {commit}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    update_dir(Path(sys.argv[1]), sys.argv[2], sys.argv[3])
