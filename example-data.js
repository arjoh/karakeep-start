const lists = [
  { id: "daily", name: "Daily links" },
  { id: "projects", name: "Projects" },
  { id: "reading", name: "Reading list" },
];

const entries = {
  daily: [
    ["OpenStreetMap", "https://www.openstreetmap.org/"],
    ["Memos", "https://www.usememos.com/", "memos"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Main_Page"],
    ["Glance dashboard", "https://github.com/glanceapp/glance", "glance"],
  ],
  projects: [
    ["Karakeep", "https://karakeep.app/", "karakeep"],
    ["MDN Web Docs", "https://developer.mozilla.org/en-US/"],
    ["Linkwarden", "https://linkwarden.app/", "linkwarden"],
    ["W3C web standards", "https://www.w3.org/"],
  ],
  reading: [
    ["Project Gutenberg", "https://www.gutenberg.org/"],
    ["Standard Ebooks", "https://standardebooks.org/"],
  ],
};

const previews = {
  karakeep: "https://raw.githubusercontent.com/karakeep-app/karakeep/main/screenshots/homepage.png",
  memos: "https://raw.githubusercontent.com/usememos/.github/main/assets/previews/timeline-light.png",
  glance: "https://raw.githubusercontent.com/glanceapp/glance/main/docs/images/readme-main-image.png",
  linkwarden: "https://raw.githubusercontent.com/linkwarden/linkwarden/main/assets/linkwarden-hero.png",
};

export const defaults = {
  "karakeep-start.visible-lists.v1": ["daily", "projects"],
  "karakeep-start.list-columns.v1": "2",
  "karakeep-start.view.v1": "list",
  "karakeep-start.language.v1": "en",
};

export function thumbnailUrl(id) {
  return previews[id];
}

export function query(procedure, input) {
  if (procedure === "lists.list") return { lists };
  if (procedure === "bookmarks.getBookmarks") {
    const bookmarks = entries[input.listId].map(([title, url, imageAssetId]) => ({
      id: url,
      title,
      content: { url, imageAssetId },
    }));
    return { bookmarks, nextCursor: null };
  }
  throw new Error("Unknown example data request");
}
