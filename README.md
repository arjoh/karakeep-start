# karakeep-start

Karakeep Start is a clean, inviting homepage for your <a href="https://github.com/karakeep-app/karakeep"><img src="https://raw.githubusercontent.com/karakeep-app/karakeep/main/apps/web/public/favicon.svg" width="16" height="16" alt=""> karakeep</a> bookmarks. You can choose which lists to display, arrange them side by side, and customize how each list looks.

If you set the dashboard URL as your **browser homepage**, your go-to links will be close at hand whenever you open it.

## Screenshots

Two-column list view in light mode, with the search field visible.

![Karakeep Start in light mode with search and two columns of example bookmarks](screenshots/dashboard.webp)

The settings panel and color scheme menu in dark mode.

![Karakeep Start settings panel with visible lists and the color scheme menu open](screenshots/settings.webp)

## What can you do with it?

- Choose which Karakeep lists to display, reorder them, and arrange them in up to four columns.
- Search your displayed bookmarks and switch between cards and a compact list view.
- Choose whether each list shows its title and thumbnails, and whether it can be collapsed.
- Use the dashboard in English or Dutch, or follow your browser language. Combine light, dark, or system appearance with a color scheme such as Solarized.

## How it works

Karakeep Start is served at `/start/` on the same origin as Karakeep. When you’re signed in to Karakeep in the same browser, the browser sends your existing session cookie with the dashboard’s requests for lists, bookmarks, and thumbnails. Your regular Karakeep login is all you need.

The dashboard consists of static HTML, CSS, and JavaScript files that can be served directly without a build step. Your display preferences are stored locally in your browser.

## Try the demo locally

With Git and Python 3 installed, run these commands to serve the demo on your own computer:

```bash
git clone https://github.com/arjoh/karakeep-start.git
cd karakeep-start
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/example.html](http://127.0.0.1:8000/example.html) in your browser. The demo uses sample bookmarks and requires no Karakeep installation or account. It loads a few preview images from GitHub. Press **Ctrl+C** in the terminal to stop the server.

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

Sign in to Karakeep and open `https://karakeep.example.com/start/` in the same browser. Under **Settings → Visible lists**, choose the lists you want to display. You can then use that URL as your browser homepage.

### Updating

```bash
git -C /srv/www/karakeep.example.com/start pull --ff-only
```
