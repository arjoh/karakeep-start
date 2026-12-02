"""Render and compare the two README images using the published standalone demo."""

import argparse
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter
from playwright.sync_api import sync_playwright


SCENARIOS = (
    ("dashboard.jpg", 1920, 1080, "light", "default"),
    ("settings.jpg", 1280, 1138, "dark", "solarized-contrast"),
)


def capture(browser, demo, width, height, theme, palette):
    settings_open = theme == "dark"
    page = browser.new_page(
        viewport={"width": width, "height": height},
        device_scale_factor=1,
        locale="en-US",
        timezone_id="UTC",
        color_scheme=theme,
        reduced_motion="reduce",
        offline=True,
    )
    try:
        page.route("http*://**/*", lambda route: route.abort())
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("""
            const preferences = {
              language: "en", theme: "%s", palette: "%s", "search-visible": true,
              "list-columns": "2", view: "list", "settings-open": %s,
              "shown-lists-expanded": true, "visible-lists": ["daily", "projects"],
            };
            for (const [key, value] of Object.entries(preferences)) {
              localStorage.setItem(`example.karakeep-start.${key}.v1`, JSON.stringify(value));
            }
        """ % (theme, palette, str(settings_open).lower()))
        page.goto(demo.resolve().as_uri())
        page.locator("#search").wait_for(state="visible")
        page.wait_for_function("""
            () => {
              const lists = document.querySelectorAll("#sections section");
              return lists.length === 2 && [...lists].every(list => list.querySelector(".card-link"));
            }
        """)
        if settings_open:
            page.locator("#list-options-toggle").click()
            page.locator(".section-options").first.wait_for(state="visible")
            page.mouse.move(0, 0)
        page.evaluate("""
            async () => {
              await document.fonts.ready;
              await Promise.all([...document.images].map(image => {
                image.loading = "eager";
                return image.decode();
              }));
            }
        """)
        if errors:
            raise RuntimeError("\n".join(errors))
        version_box = page.locator("#build-version").bounding_box()
        return page.screenshot(type="jpeg", quality=90, animations="disabled"), version_box
    finally:
        page.close()


def visually_changed(baseline, render, version_box):
    if not baseline.exists():
        return True
    with Image.open(baseline) as original, Image.open(BytesIO(render)) as updated:
        if original.size != updated.size:
            return True
        # Blur away subpixel rasterization and JPEG noise before checking local changes.
        diff = ImageChops.difference(
            original.convert("RGB").filter(ImageFilter.GaussianBlur(1)),
            updated.convert("RGB").filter(ImageFilter.GaussianBlur(1)),
        )
    if version_box:
        x, y = version_box["x"], version_box["y"]
        ImageDraw.Draw(diff).rectangle(
            (x - 6, y - 4, x + version_box["width"] + 6, y + version_box["height"] + 4),
            fill=0,
        )
    red, green, blue = diff.split()
    mask = ImageChops.lighter(ImageChops.lighter(red, green), blue).point(
        [0] * 24 + [255] * 232
    )
    # Overlapping windows keep a small UI change visible at tile boundaries.
    for top in range(0, mask.height, 32):
        for left in range(0, mask.width, 32):
            tile = mask.crop((left, top, min(left + 64, mask.width), min(top + 64, mask.height)))
            if tile.histogram()[255] >= 60:
                return True
    return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--demo", type=Path, default=Path("example.html"))
    parser.add_argument("--baseline", type=Path, default=Path("screenshots"))
    parser.add_argument("--pending", type=Path)
    parser.add_argument("--output", type=Path, default=Path("screenshots"))
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name, width, height, theme, palette in SCENARIOS:
            render, version_box = capture(browser, args.demo, width, height, theme, palette)
            changed = visually_changed(args.baseline / name, render, version_box)
            if changed:
                if args.pending and not visually_changed(args.pending / name, render, version_box):
                    render = (args.pending / name).read_bytes()
                (args.output / name).write_bytes(render)
            print(f"{name}: {'visual change' if changed else 'unchanged'}", flush=True)


if __name__ == "__main__":
    main()
