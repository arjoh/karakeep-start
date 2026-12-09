async function query(procedure, input) {
  const params = new URLSearchParams({
    batch: "1",
    input: JSON.stringify({ 0: input === undefined
      ? { json: null, meta: { values: ["undefined"] } }
      : { json: input } }),
  });
  const response = await fetch(`/api/trpc/${procedure}?${params}`, {
    credentials: "same-origin", cache: "no-store",
  });
  if (response.status === 401 ||
      (response.redirected && new URL(response.url).pathname.startsWith("/signin"))) {
    throw new SessionExpired();
  }
  if (!response.headers.get("content-type")?.includes("json")) throw new Error("Unexpected response from Karakeep.");
  const payload = await response.json();
  const item = Array.isArray(payload) ? payload[0] : payload;
  if ((item?.error?.json ?? item?.error)?.data?.code === "UNAUTHORIZED") throw new SessionExpired();
  if (!response.ok || !item?.result?.data?.json) throw new Error("Karakeep could not complete the request.");
  return item.result.data.json;
}

export class SessionExpired extends Error {}

export async function fetchLists() {
  const { lists } = await query("lists.list");
  if (!Array.isArray(lists)) throw new Error("Karakeep did not return lists.");
  return lists;
}

export async function fetchBookmarks(listId) {
  const bookmarks = [];
  const cursors = new Set();
  let cursor = null;
  do {
    const page = await query("bookmarks.getBookmarks", { listId, cursor, limit: 100, includeContent: false });
    if (!Array.isArray(page.bookmarks)) throw new Error("Karakeep did not return bookmarks.");
    for (const bookmark of page.bookmarks) {
      if (typeof bookmark.content?.url !== "string") continue;
      let url;
      try { url = new URL(bookmark.content.url); }
      catch { continue; }
      if (!["http:", "https:"].includes(url.protocol)) continue;
      const assets = Array.isArray(bookmark.assets) ? bookmark.assets : [];
      const preview = assets.find(asset => asset.assetType === "bannerImage")
        ?? assets.find(asset => asset.assetType === "screenshot");
      bookmarks.push({
        url: url.href,
        domain: url.hostname,
        title: bookmark.title || bookmark.content.title || url.hostname,
        imageId: bookmark.content.imageAssetId || preview?.id,
      });
    }
    cursor = page.nextCursor ?? null;
    if (cursor !== null) {
      const cursorKey = JSON.stringify(cursor);
      if (cursors.has(cursorKey)) throw new Error("Karakeep returned a repeated page.");
      cursors.add(cursorKey);
    }
  } while (cursor !== null);
  return bookmarks;
}

export function signInUrl() {
  const { pathname, search, hash } = location;
  return "/signin?" + new URLSearchParams({ redirectUrl: pathname + search + hash });
}
