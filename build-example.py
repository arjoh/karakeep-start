"""Rebuild the standalone example.html from the dashboard sources."""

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
    translations = replace_once(read("translations.js"), "export const translations", "const translations")
    version = replace_once(read("version.js"), "export const version", "const version")
    data = read("example-data.js").replace("export const ", "const ").replace("export function ", "function ")
    app = replace_once(
        read("app.js"),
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

    html = read("index.html")
    for old, new in [
        ('<html lang="en">', '<html lang="en" data-example>'),
        ("<title>karakeep-start</title>", "<title>karakeep-start example</title>"),
        ('<link rel="stylesheet" href="/start/styles.css">', f"<style>\n{read('styles.css').rstrip()}\n</style>"),
        ('karakeep-link" href="/"', 'karakeep-link" href="https://karakeep.app/"'),
        ('<script type="module" src="/start/app.js"></script>', f"<script>\n{script}\n</script>"),
    ]:
        html = replace_once(html, old, new)

    (ROOT / "example.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    build_example()
