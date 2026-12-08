# karakeep-start

Karakeep Start is a clean, inviting homepage for your <a href="https://github.com/karakeep-app/karakeep"><img src="https://raw.githubusercontent.com/karakeep-app/karakeep/main/apps/web/public/favicon.svg" width="16" height="16" alt=""> karakeep</a> bookmarks. You can choose which lists to display, arrange them side by side, and customize how each list looks.

If you set the dashboard URL as your **browser homepage**, your go-to links will be close at hand whenever you open it.

## Screenshots

Two-column list view in light mode, with the search field visible.

![Karakeep Start in light mode with search and two columns of example bookmarks](screenshots/dashboard.jpg)

The settings panel in the dark Solarized+ color scheme, with search visible and List settings enabled.

![General settings and visible lists above the accent color, display, title, and collapse controls for each list](screenshots/settings.jpg)

## Tabler prototype

Open `/start/index-tabler.html` on your Karakeep host to try the optional Tabler entry. The default `/start/` page and standalone example keep their existing appearance. Both live pages use the same Karakeep requests, browser preferences, settings, and keyboard controls.

The prototype uses a local, approximately 14 KiB CSS subset of [Tabler Core 1.8.2](https://www.npmjs.com/package/@tabler/core/v/1.8.2) under the [MIT license](vendor/tabler/LICENSE). `vendor/tabler/components.css` contains the root tokens and base card, navbar, button and form rules selected from `dist/css/tabler.min.css`. It includes no Tabler JavaScript or fonts. The shared dashboard styles still drive layout, light and dark behavior, and Solarized palettes. Tabler adds component styling and subtly changes the default light accent.

When changing shared controls, keep the markup in both entry pages synchronized. Upgrading Tabler requires reviewing and re-extracting the CSS subset. The existing README screenshot workflow continues to render the default standalone example.

## Solarized palettes

Solarized uses Ethan Schoonover's original colors for a restrained look. Solarized+ uses derived shades for clearer separation between the canvas, cards, and controls. Both palettes work with light, dark, and system appearance on either dashboard entry point.

Representative contrast ratios use the [WCAG AA text threshold](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) of 4.5:1 for normal text and the [non-text threshold](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) of 3:1 for essential control boundaries and states.

| Pair | Solarized light | Solarized dark | Solarized+ light | Solarized+ dark |
| --- | ---: | ---: | ---: | ---: |
| Main text on cards | 12.05 | 4.86 | 10.86 | 10.18 |
| Secondary text on cards | 4.99 | 4.11 | 5.97 | 5.94 |
| Secondary text on canvas | 4.39 | 4.75 | 5.37 | 7.15 |
| Control border against its surface | 4.13 | 4.11 | 4.20 | 3.65 |
| Selected marker against its fill | 10.61 | 5.61 | 3.89 | 3.53 |

Vanilla Solarized retains its original shades for secondary labels, including the light canvas and dark cards where those pairs fall below 4.5:1. Card separators are decorative. These checks cover representative foreground and background pairs.

## What can you do with it?

- Choose which Karakeep lists to display, reorder them, and arrange them in up to four columns.
- Search your displayed bookmarks and switch between cards and a compact list view. With search visible, press `/` to focus it, use the up and down arrows to move through results, and press Enter to open a bookmark.
- Under **Settings → List settings**, use the icon to the left of the **Title** switch to choose **Thumbnail left**, **Thumbnail top**, **No thumbnail**, or **Icon tiles**. Icon tiles use site initials, keeping bookmark destinations from receiving requests as the dashboard loads. Use the switches below the header to control the title and whether the list can collapse. The accent color button sits to the left of the display button. Choose a color or select **None** to clear it.
- Use the dashboard in English or Dutch, or follow your browser language. Combine light, dark, or system appearance with a color scheme such as Solarized.
- Use the download and upload buttons next to **Settings file** to export your preferences or import them in another browser. Importing replaces the preferences after confirmation.

## How it works

Karakeep Start is served at `/start/` on the same origin as Karakeep. When you’re signed in to Karakeep in the same browser, the browser sends your existing session cookie with the dashboard’s requests for lists, bookmarks, and thumbnails. Your regular Karakeep login is all you need.

The dashboard consists of static HTML, CSS, and JavaScript files that can be served directly without a build step. Your display preferences are stored locally in your browser.

## Try the demo locally

[Download `example.html`](https://github.com/arjoh/karakeep-start/raw/refs/heads/main/example.html), then open the saved file in your browser. If the link opens as source text, save it as `example.html` first.

The demo includes sample bookmarks and their previews. It runs offline without a web server or a Karakeep account.

## Installation with Nginx Proxy Manager

You’ll need a working Karakeep installation with an existing **Proxy Host** in Nginx Proxy Manager (NPM). This example uses `https://karakeep.example.com`.

### 1. Clone the repository

On the machine running NPM, clone the repository into a directory named `start`. Make sure the parent directory exists and that you can write to it.

```bash
git clone https://github.com/arjoh/karakeep-start.git \
  /srv/www/karakeep.example.com/start
```

If NPM runs in Docker, add this read-only bind mount to the `volumes` of your NPM service and apply the updated Compose configuration. The `root` directive in the next step refers to the path **inside the container**.

```yaml
- /srv/www/karakeep.example.com/start:/srv/www/karakeep.example.com/start:ro
```

### 2. Configure `/start/` in NPM

Open your existing Karakeep Proxy Host. Under **Advanced → Custom Nginx Configuration**, add the following block, replacing any existing rules for `/start`. Set `root` to the **parent directory** of `start`.

```nginx
location = /start {
    return 302 /start/$is_args$args;
}

location ^~ /start/ {
    root /srv/www/karakeep.example.com;
    index index.html;
    autoindex off;
    try_files $uri $uri/ =404;

    location ~ /\. {
        return 404;
    }
}
```

Nginx serves the dashboard files directly. Hidden files and directories, including `.git`, return a 404.

### 3. Open the dashboard

Open `https://karakeep.example.com/start/`. If you need to sign in, Karakeep Start takes you to the Karakeep sign-in page and brings you back after login. Under **Settings → Visible lists**, choose the lists you want to display. You can then use that URL as your browser homepage.

### Updating

```bash
git -C /srv/www/karakeep.example.com/start pull --ff-only
```

## Development and releases

Work on `develop`. To preview source changes, run `python3 build.py example` and open `example.html` directly. The script runs offline with the Python 3 standard library.

The **Publish dashboard** workflow serializes releases. It generates `js/version.js` and `example.html` on `develop` and commits them as `Prepare vX.Y.Z`. It publishes that exact tree on `main` with a `Publish vX.Y.Z` merge commit. A release containing only README screenshot changes keeps the current version. If publication stops after preparation, rerun **Publish dashboard**. The workflow reuses the already prepared version.

### Refreshing README screenshots

**Refresh README screenshots** runs daily and can be dispatched from the Actions tab on `main`. The daily check compares the published dashboard sources with the last successful scheduled check. It skips documentation, screenshots, release artifacts, and workflow maintenance. The first scheduled run looks back 24 hours. Manual runs bypass the source check. The workflow renders the published standalone demo offline. When it sees a meaningful visual change, it commits the affected JPEGs to `develop` and publishes the same tree to `main` at the current version. Both branches advance together. If a dashboard publication has moved the input or is still pending, run the screenshot workflow again after publication. The workflow needs read access to Actions run history and write access to contents.

For local regeneration, use Python 3.13 on Ubuntu 24.04 with the pinned Playwright and Pillow dependencies. Start from the published `main` checkout and run:

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r scripts/screenshot-requirements.txt
python -m playwright install --with-deps chromium
python scripts/screenshots.py
```

The script leaves existing JPEGs in place when the only differences fall below the visual threshold or are confined to the version label.
