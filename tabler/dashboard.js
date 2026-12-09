import { fetchBookmarks, fetchLists, SessionExpired, signInUrl } from "./karakeep.js";

const prefix = "karakeep-start.tabler.";
const search = document.querySelector("#search");
const groups = document.querySelector("#groups");
const status = document.querySelector("#status");
const resultCount = document.querySelector("#result-count");
const navigation = document.querySelector("#list-navigation");
const settings = document.querySelector("#settings");
const settingsLists = document.querySelector("#settings-lists");
const settingsButton = document.querySelector("#open-settings");
const layoutButtons = [...document.querySelectorAll("[data-layout]")];
const appearanceSelect = document.querySelector("#appearance");
const targetSelect = document.querySelector("#link-target");
const previewsSwitch = document.querySelector("#previews");
const listResults = new Map();
const collapsed = new Set();
let lists = [];
let visibleIds = [];
let activeList = null;
let layout = read("layout") === "list" ? "list" : "grid";

function read(name) {
  try { return localStorage.getItem(prefix + name); }
  catch { return null; }
}

function save(name, value) {
  try { localStorage.setItem(prefix + name, value); }
  catch { /* Controls still work for this visit. */ }
}

function savedLists() {
  try {
    const ids = JSON.parse(read("lists"));
    return Array.isArray(ids) ? [...new Set(ids)] : null;
  } catch { return null; }
}

function element(tag, classes, label) {
  const node = document.createElement(tag);
  if (classes) node.className = classes;
  if (label !== undefined) node.textContent = label;
  return node;
}

function icon(name, classes = "") {
  const ns = "http://www.w3.org/2000/svg";
  const graphic = document.createElementNS(ns, "svg");
  graphic.setAttribute("class", `icon ${classes}`);
  graphic.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", `#icon-${name}`);
  graphic.append(use);
  return graphic;
}

function iconButton(name, label) {
  const button = element("button", "btn btn-icon btn-ghost-secondary");
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.append(icon(name));
  return button;
}

function showError(container, error, retry, message) {
  if (error instanceof SessionExpired) {
    const signin = element("a", "btn btn-primary btn-sm", "Sign in");
    signin.href = signInUrl();
    container.append("Your Karakeep session has ended.", signin);
    return;
  }
  const button = element("button", "btn btn-outline-secondary btn-sm", "Retry");
  button.type = "button";
  button.addEventListener("click", retry);
  container.append(message, button);
}

function visibleLists() {
  const byId = new Map(lists.map(list => [list.id, list]));
  return visibleIds.map(id => byId.get(id)).filter(Boolean);
}

function navItem(id, label) {
  const button = element("button", "list-nav-item");
  button.type = "button";
  button.dataset.list = id ?? "";
  button.append(icon(id === null ? "bookmark" : "folder"), element("span", "", label));
  button.addEventListener("click", () => {
    activeList = id;
    renderNavigation();
    renderGroups();
    navigation.querySelector('[aria-current="true"]').focus();
  });
  return button;
}

function renderNavigation() {
  navigation.replaceChildren(navItem(null, "All bookmarks"),
    ...visibleLists().map(list => navItem(list.id, list.name)));
  for (const button of navigation.children) {
    if (button.dataset.list === (activeList ?? "")) button.setAttribute("aria-current", "true");
  }
  document.querySelector("#sidebar").hidden = !visibleIds.length;
}

function renderSettings() {
  const orderedLists = visibleLists();
  const visible = new Set(visibleIds);
  const rows = [...orderedLists, ...lists.filter(list => !visible.has(list.id))].map(list => {
    const row = element("li");
    const label = element("label");
    const input = element("input", "form-check-input");
    input.type = "checkbox";
    input.checked = visible.has(list.id);
    input.addEventListener("change", () => {
      visibleIds = input.checked ? [...visibleIds, list.id] : visibleIds.filter(id => id !== list.id);
      if (!visibleIds.includes(activeList)) activeList = null;
      updateLists();
      [...settingsLists.querySelectorAll("input")].find(box => box.value === list.id)?.focus();
    });
    input.value = list.id;
    label.append(input, element("span", "", list.name));
    row.append(label);

    const index = visibleIds.indexOf(list.id);
    if (index >= 0) {
      for (const [direction, offset] of [["up", -1], ["down", 1]]) {
        const button = iconButton(direction, `Move ${list.name} ${direction}`);
        const destination = index + offset;
        button.disabled = destination < 0 || destination >= visibleIds.length;
        button.addEventListener("click", () => {
          [visibleIds[index], visibleIds[destination]] = [visibleIds[destination], visibleIds[index]];
          updateLists();
          const nextButton = [...settingsLists.querySelectorAll("button:not(:disabled)")].find(move =>
            move.getAttribute("aria-label") === button.getAttribute("aria-label"));
          const checkbox = [...settingsLists.querySelectorAll("input")].find(box => box.value === list.id);
          (nextButton ?? checkbox)?.focus();
        });
        row.append(button);
      }
    }
    return row;
  });
  if (!rows.length) rows.push(element("li", "group-message", "No lists available."));
  settingsLists.replaceChildren(...rows);
}

function updateLists() {
  save("lists", JSON.stringify(visibleIds));
  renderNavigation();
  renderSettings();
  renderGroups();
  for (const list of visibleLists()) {
    if (!listResults.has(list.id)) loadList(list);
  }
}

function bookmarkCard(bookmark) {
  const link = element("a", "card bookmark");
  link.href = bookmark.url;
  if (targetSelect.value === "new") {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  if (bookmark.imageId && previewsSwitch.checked && layout === "grid") {
    const preview = element("img", "bookmark-preview");
    preview.alt = "";
    preview.loading = "lazy";
    preview.src = `/api/assets/${encodeURIComponent(bookmark.imageId)}`;
    preview.addEventListener("error", () => preview.remove(), { once: true });
    link.append(preview);
  }
  const initial = bookmark.domain.replace(/^www\./, "").match(/[\p{L}\p{N}]/u)?.[0] ?? "?";
  const avatar = element("span", "avatar avatar-sm bg-primary-lt", initial.toUpperCase());
  avatar.setAttribute("aria-hidden", "true");
  const copy = element("span", "bookmark-copy");
  copy.append(element("span", "bookmark-title", bookmark.title), element("span", "bookmark-domain", bookmark.domain));
  const body = element("span", "bookmark-body");
  body.append(avatar, copy, icon("external", "bookmark-arrow"));
  link.append(body);
  return link;
}

function groupSection(list, result, matches, term) {
  const section = element("section", "group");
  const header = element("div", "group-header");
  const heading = element("h2");
  const name = element("button", "group-title");
  const key = `group-${lists.indexOf(list)}`;
  const content = element("div");
  content.id = key;
  name.type = "button";
  name.setAttribute("aria-controls", key);
  function show(open) {
    content.hidden = !open;
    name.setAttribute("aria-expanded", String(open));
  }
  show(Boolean(term) || !collapsed.has(list.id));
  name.append(icon("chevron"), element("span", "", list.name));
  name.addEventListener("click", () => {
    if (content.hidden) collapsed.delete(list.id);
    else collapsed.add(list.id);
    show(content.hidden);
  });
  const external = element("a", "btn btn-icon btn-ghost-secondary group-icon");
  external.href = `/dashboard/lists/${encodeURIComponent(list.id)}`;
  external.ariaLabel = `Open ${list.name} in Karakeep`;
  external.title = external.ariaLabel;
  external.append(icon("external"));
  heading.append(name);
  header.append(heading, external);
  if (matches.length) {
    content.className = "bookmark-grid";
    content.dataset.layout = layout;
    content.append(...matches.map(bookmarkCard));
  } else {
    content.className = "group-message";
    if (result?.error) showError(content, result.error, () => loadList(list), "Could not load bookmarks.");
    else content.textContent = result?.bookmarks ? "No links in this list." : "Loading bookmarks…";
  }
  section.append(header, content);
  return section;
}

function renderGroups() {
  const term = search.value.trim().toLocaleLowerCase();
  const candidates = visibleLists().filter(list => activeList === null || list.id === activeList);
  let count = 0;
  let incomplete = false;
  const sections = [];
  for (const list of candidates) {
    const result = listResults.get(list.id);
    const matches = (result?.bookmarks ?? []).filter(bookmark =>
      !term || `${bookmark.title} ${bookmark.domain} ${bookmark.url}`.toLocaleLowerCase().includes(term));
    incomplete ||= !result?.bookmarks;
    count += matches.length;
    if (!term || matches.length || !result?.bookmarks) sections.push(groupSection(list, result, matches, term));
  }
  groups.replaceChildren(...sections);
  document.querySelector("#dashboard-title").textContent = lists.find(list => list.id === activeList)?.name ?? "All bookmarks";
  resultCount.textContent = candidates.length && (!incomplete || count)
    ? `${count} ${term ? (count === 1 ? "match" : "matches") : (count === 1 ? "bookmark" : "bookmarks")}` : "";
  status.textContent = !candidates.length ? "Choose the lists to show in Settings."
    : !sections.length ? "No matches for this search." : "";
}

async function loadList(list) {
  listResults.set(list.id, {});
  renderGroups();
  try { listResults.set(list.id, { bookmarks: await fetchBookmarks(list.id) }); }
  catch (error) { listResults.set(list.id, { error }); }
  renderGroups();
}

function setLayout(value) {
  layout = value;
  for (const button of layoutButtons) button.setAttribute("aria-pressed", String(button.dataset.layout === value));
}

search.addEventListener("input", renderGroups);
document.addEventListener("keydown", event => {
  if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
      settings.open || search.disabled || event.target.closest("input, textarea, select, [contenteditable]")) return;
  event.preventDefault();
  search.focus();
});
for (const button of layoutButtons) {
  button.addEventListener("click", () => {
    setLayout(button.dataset.layout);
    save("layout", layout);
    if (!search.disabled) renderGroups();
  });
}
settingsButton.addEventListener("click", () => settings.showModal());
appearanceSelect.addEventListener("change", () => {
  save("appearance", appearanceSelect.value);
  document.dispatchEvent(new CustomEvent("tabler-appearance-change", { detail: appearanceSelect.value }));
});
targetSelect.addEventListener("change", () => {
  save("linkTarget", targetSelect.value);
  if (!search.disabled) renderGroups();
});
previewsSwitch.addEventListener("change", () => {
  save("previews", String(previewsSwitch.checked));
  if (!search.disabled) renderGroups();
});

async function init() {
  status.textContent = "Loading lists…";
  try { lists = await fetchLists(); }
  catch (error) {
    status.textContent = "";
    showError(status, error, init, "Could not load your lists.");
    return;
  }
  if (!lists.length) {
    status.textContent = "Create a list in Karakeep to start browsing your bookmarks.";
    renderSettings();
    return;
  }
  const knownIds = new Set(lists.map(list => list.id));
  visibleIds = (savedLists() ?? lists.map(list => list.id)).filter(id => knownIds.has(id));
  search.disabled = false;
  renderNavigation();
  renderSettings();
  renderGroups();
  for (const list of visibleLists()) loadList(list);
}

const appearance = read("appearance");
appearanceSelect.value = ["light", "dark"].includes(appearance) ? appearance : "system";
targetSelect.value = read("linkTarget") === "new" ? "new" : "current";
previewsSwitch.checked = read("previews") === "true";
setLayout(layout);
init();
