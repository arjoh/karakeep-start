"""Increment the patch version from the current published commit."""

import re
import subprocess
from pathlib import Path


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    source = subprocess.check_output(["git", "show", "HEAD:version.js"], cwd=root, text=True)
    match = re.fullmatch(r'export const version = "(\d+)\.(\d+)\.(\d+)";\n', source)
    if not match:
        raise ValueError("Expected a patch version in HEAD:version.js")

    major, minor, patch = map(int, match.groups())
    (root / "version.js").write_text(
        f'export const version = "{major}.{minor}.{patch + 1}";\n', encoding="utf-8"
    )
