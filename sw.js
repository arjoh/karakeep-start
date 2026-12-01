// Only control the dashboard, never Karakeep navigation or API queries.
const PREFIX = "karakeep-start-shell-";
const SHELL = ["index.html", "styles.css", "app.js", "translations.js", "version.js"];
const root = new URL("./", self.location.href);
const urls = SHELL.map(path => new URL(path, root).href);
const META = PREFIX + "pointer";
const pointer = new URL("__offline_shell__", root).href;
let refreshing;
async function activeCache() {
  const response = await (await caches.open(META)).match(pointer);
  return response ? caches.open(await response.text()) : null;
}
async function refreshShell() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const responses = await Promise.all(urls.map(url => fetch(url, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000)
    })));
    for (let i = 0; i < responses.length; i++) {
      const type = responses[i].headers.get("content-type") || "";
      if (!responses[i].ok || !(i === 0 ? type.includes("html") :
        i === 1 ? type.includes("css") : /javascript|ecmascript/.test(type))) {
        throw new Error("Incomplete dashboard shell");
      }
    }
    const version = await responses[4].clone().text();
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(version));
    const name = PREFIX + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
    const previous = await (await caches.open(META)).match(pointer);
    if (previous && await previous.text() === name) return caches.open(name);
    const cache = await caches.open(name);
    try {
      await Promise.all(urls.map((url, i) => cache.put(url, responses[i])));
      await (await caches.open(META)).put(pointer, new Response(name));
    } catch (error) {
      await caches.delete(name);
      throw error;
    }
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== META && key !== name) await caches.delete(key);
    }
    return cache;
  })().finally(() => { refreshing = null; });
  return refreshing;
}
self.addEventListener("install", event => {
  event.waitUntil(refreshShell().then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== root.origin) return;
  if (request.mode === "navigate" &&
      (url.pathname === root.pathname || url.pathname === new URL("index.html", root).pathname)) {
    event.respondWith((async () => {
      let cache;
      try { cache = await refreshShell(); }
      catch { cache = await activeCache(); }
      if (!cache) return fetch(request);
      return (await cache.match(urls[0])) || fetch(request);
    })());
  } else if (urls.slice(1).includes(url.href)) {
    event.respondWith((async () => {
      const cache = await activeCache();
      return (await cache?.match(request)) || fetch(request);
    })());
  }
});
