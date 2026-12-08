"""Rebuild the standalone example.html from the dashboard sources."""

import argparse
import re
import subprocess
from pathlib import Path
from textwrap import indent


ROOT = Path(__file__).resolve().parent


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f"Expected one occurrence of {old!r}")
    return source.replace(old, new, 1)


def build_example():
    translations = replace_once(read("js/translations.js"), "export const translations", "const translations")
    version = replace_once(read("js/version.js"), "export const version", "const version")
    data = read("js/example-data.js").replace("export const ", "const ").replace("export function ", "function ")
    app = replace_once(
        read("js/app.js"),
        'import { translations } from "./translations.js";\n'
        'import { version } from "./version.js";\n\n',
        "",
    )
    app = replace_once(
        app,
        'const example = document.documentElement.hasAttribute("data-example")\n'
        '  ? await import("./example-data.js") : null;\n',
        "",
    )
    script = (
        f"{translations.strip()}\n{version.strip()}\n\n"
        "const example = (() => {\n"
        f"{indent(data.strip(), '  ')}\n"
        "  return { defaults, thumbnailUrl, query };\n"
        "})();\n\n"
        f"{app.strip()}"
    )
    if "</script" in script.lower():
        raise ValueError("The bundled JavaScript contains an HTML script end tag")

    styles = "\n".join(read(path).rstrip() for path in ("css/themes.css", "css/styles.css"))
    html = read("index.html")
    for old, new in [
        ('<html lang="en">', '<html lang="en" data-example>'),
        ("<title>karakeep-start</title>", "<title>karakeep-start example</title>"),
        (
            '<link rel="stylesheet" href="/start/css/themes.css">\n'
            '<link rel="stylesheet" href="/start/css/styles.css">',
            f"<style>\n{styles}\n</style>",
        ),
        ('karakeep-link" href="/"', 'karakeep-link" href="https://karakeep.app/"'),
        ('<script type="module" src="/start/js/app.js"></script>', f"<script>\n{script}\n</script>"),
    ]:
        html = replace_once(html, old, new)

    (ROOT / "example.html").write_text(html, encoding="utf-8")


def published_version_path(base):
    for path in ("js/version.js", "version.js"):
        exists = subprocess.run(
            ["git", "cat-file", "-e", f"{base}:{path}"], cwd=ROOT, stderr=subprocess.DEVNULL,
        )
        if exists.returncode == 0:
            return path
    raise ValueError(f"No version module in {base}")


def bump_patch_version(base):
    # The first release after the asset move still reads the previous version from main.
    source = subprocess.check_output(
        ["git", "show", f"{base}:{published_version_path(base)}"], cwd=ROOT, text=True,
    )
    match = re.fullmatch(r'export const version = "(\d+)\.(\d+)\.(\d+)";\n', source)
    if not match:
        raise ValueError("Expected a patch version in the base commit")

    major, minor, patch = map(int, match.groups())
    (ROOT / "js/version.js").write_text(
        f'export const version = "{major}.{minor}.{patch + 1}";\n', encoding="utf-8"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build dashboard release files.")
    parser.add_argument("command", choices=("version", "example"))
    parser.add_argument("--base", default="HEAD", help="Commit containing the starting version")
    args = parser.parse_args()
    if args.command == "version":
        bump_patch_version(args.base)
    else:
        build_example()
