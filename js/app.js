import { translations } from "./translations.js";
import { version } from "./version.js";

document.querySelector("#build-version").textContent = `v${version}`;

const example = document.documentElement.hasAttribute("data-example")
  ? await import("./example-data.js") : null;
const preferencePrefix = example ? "example." : "";

const search = document.querySelector("#search");
const searchBox = search.parentElement;
const clearSearch = document.querySelector("#clear-search");
const searchStatus = document.querySelector("#search-status");
const settings = document.querySelector("#settings");
const choices = document.querySelector("#choices");
const status = document.querySelector("#status");
const sections = document.querySelector("#sections");
const page = sections.closest(".page");
const storageKey = "karakeep-start.visible-lists.v1";
const sectionKey = "karakeep-start.section-order.v1";
const pending = new Map();
let renderVersion = 0;
const viewButtons = [...document.querySelectorAll(".views button")];
const settingsToggle = document.querySelector("#settings-toggle");
const listOptionsToggle = document.querySelector("#list-options-toggle");
const orderToggle = document.querySelector("#order-toggle");
let drag = null;

function readPref(key, fallback) {
  const defaultValue = example?.defaults[key] ?? fallback;
  try { return JSON.parse(localStorage.getItem(preferencePrefix + key)) ?? defaultValue; }
  catch { return defaultValue; }
}

function writePref(key, value) {
  try { localStorage.setItem(preferencePrefix + key, JSON.stringify(value)); }
  catch { /* Changes still apply during this visit. */ }
}

const languagePicker = document.querySelector("#language-picker");
const languageTrigger = languagePicker.querySelector("summary");
const languageButtons = [...languagePicker.querySelectorAll("[data-language]")];
const languageKey = "karakeep-start.language.v1";
const translationAttributes = ["aria-label", "title", "placeholder"];
const savedLanguage = readPref(languageKey, "system");
let languagePreference = languageButtons.some(button => button.dataset.language === savedLanguage)
  ? savedLanguage : "system";

function translateNode(node) {
  const messages = translations[document.documentElement.lang];
  const localize = key => messages[key].replace("{name}", () => node.dataset.i18nName ?? "");
  if (node.dataset.i18n) node.textContent = localize(node.dataset.i18n);
  for (const attr of translationAttributes) {
    const key = node.getAttribute("data-i18n-" + attr);
    if (key) node.setAttribute(attr, localize(key));
  }
}

function setTranslation(node, key, attr = "") {
  const marker = attr ? "data-i18n-" + attr : "data-i18n";
  if (key) node.setAttribute(marker, key);
  else {
    node.removeAttribute(marker);
    node.textContent = "";
  }
  translateNode(node);
  return node;
}

function applyLanguage() {
  const browserLanguage = (navigator.languages?.[0] || navigator.language || "").toLowerCase();
  const systemLanguage = browserLanguage.split("-")[0] === "nl" ? "nl" : "en";
  document.documentElement.lang = languagePreference === "system" ? systemLanguage : languagePreference;
  for (const button of languageButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.language === languagePreference));
  }
  const selector = ["[data-i18n]", ...translationAttributes.map(attr => "[data-i18n-" + attr + "]")].join(", ");
  document.querySelectorAll(selector).forEach(translateNode);
  sortChoices();
}

for (const button of languageButtons) {
  button.addEventListener("click", () => {
    languagePreference = button.dataset.language;
    writePref(languageKey, languagePreference);
    applyLanguage();
    languagePicker.open = false;
    languageTrigger.focus();
  });
}
languagePicker.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !languagePicker.open) return;
  event.preventDefault();
  languagePicker.open = false;
  languageTrigger.focus();
});
document.addEventListener("click", event => {
  if (languagePicker.open && !languagePicker.contains(event.target)) languagePicker.open = false;
});
window.addEventListener("languagechange", applyLanguage);
applyLanguage();

const themeToggle = document.querySelector("#theme-toggle");
const themeState = document.querySelector("#theme-state");
const themeIcons = themeToggle.querySelectorAll("[data-theme-icon]");
const themeModes = ["system", "light", "dark"];
const themeKey = "karakeep-start.theme.v1";
const paletteSelect = document.querySelector("#palette");
const paletteKey = "karakeep-start.palette.v1";

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  for (const icon of themeIcons) icon.toggleAttribute("hidden", icon.dataset.themeIcon !== theme);
  setTranslation(themeToggle, theme, "title");
  setTranslation(themeState, theme);
}

const savedTheme = readPref(themeKey, "system");
const savedPalette = readPref(paletteKey, savedTheme === "solarized" ? "solarized" : "default");
paletteSelect.value = savedPalette;
if (paletteSelect.selectedIndex === -1) paletteSelect.value = "default";
document.documentElement.dataset.palette = paletteSelect.value;
if (savedTheme === "solarized") {
  writePref(paletteKey, paletteSelect.value);
  writePref(themeKey, "system");
}
paletteSelect.addEventListener("change", () => {
  document.documentElement.dataset.palette = paletteSelect.value;
  writePref(paletteKey, paletteSelect.value);
});
applyTheme(themeModes.includes(savedTheme) ? savedTheme : "system");
themeToggle.addEventListener("click", () => {
  const current = themeModes.indexOf(document.documentElement.dataset.theme);
  const next = themeModes[(current + 1) % themeModes.length];
  applyTheme(next);
  writePref(themeKey, next);
});

const linkTargetButtons = [...document.querySelectorAll("[data-link-target]")];
const linkTargetKey = "karakeep-start.link-target.v1";
let linkTarget = readPref(linkTargetKey, "current") === "new" ? "new" : "current";

function applyLinkTarget(anchor) {
  anchor.target = linkTarget === "new" ? "_blank" : "_self";
}

function showLinkTarget() {
  for (const button of linkTargetButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.linkTarget === linkTarget));
  }
  for (const anchor of sections.querySelectorAll(".card-link")) {
    applyLinkTarget(anchor);
  }
}

showLinkTarget();
for (const button of linkTargetButtons) {
  button.addEventListener("click", () => {
    linkTarget = button.dataset.linkTarget;
    writePref(linkTargetKey, linkTarget);
    showLinkTarget();
  });
}

const listPreferences = new Map();
const listLayouts = {
  left: { label: "thumbnailLeft", icon: '<rect x="3" y="6" width="7" height="12" rx="1"/><path d="M14 9h7m-7 6h7"/>' },
  top: { label: "thumbnailTop", icon: '<rect x="3" y="3" width="18" height="8" rx="1"/><path d="M3 15h18M3 20h13"/>' },
  off: { label: "thumbnailOff", icon: '<path d="M3 6h18M3 12h18M3 18h13"/>' },
  tiles: { label: "iconTiles", icon: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>' },
};
const collapsedListsKey = "karakeep-start.collapsed-lists.v1";
const savedCollapsedLists = readPref(collapsedListsKey, []);
const collapsedLists = new Set(Array.isArray(savedCollapsedLists) ? savedCollapsedLists : []);

const listPreferencesPrefix = "karakeep-start.list-preferences.v1.";
const linkOrderPrefix = "karakeep-start.link-order.v1.";

function listPreferencesKey(id) {
  return listPreferencesPrefix + id;
}

function isAccentColor(value) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

function readListPreferences(id) {
  const saved = readPref(listPreferencesKey(id), {});
  return {
    showTitle: saved.showTitle !== false,
    collapsible: saved.collapsible === true,
    thumbnailPosition: ["left", "top", "off"].includes(saved.thumbnailPosition)
      ? saved.thumbnailPosition : saved.showThumbnails === false ? "off" : "left",
    showTiles: saved.showTiles === true,
    ...(isAccentColor(saved.accentColor) ? { accentColor: saved.accentColor.toLowerCase() } : {}),
  };
}

function listOption(list, property, caption) {
  const preferences = listPreferences.get(list.id);
  const label = element("label", "");
  label.className = "section-option";
  const input = document.createElement("input");
  input.className = "setting-switch";
  input.type = "checkbox";
  input.setAttribute("role", "switch");
  input.checked = preferences[property];
  input.addEventListener("change", () => {
    preferences[property] = input.checked;
    writePref(listPreferencesKey(list.id), preferences);
    filterLinks();
  });
  label.append(setTranslation(element("span", ""), caption), input);
  return label;
}

const listAccentColors = {
  light: ["#2563eb", "#0f766e", "#4d7c0f", "#b45309", "#be185d", "#7c3aed"],
  dark: ["#60a5fa", "#2dd4bf", "#a3e635", "#fbbf24", "#f472b6", "#a78bfa"],
  solarized: ["#268bd2", "#2aa198", "#859900", "#b58900", "#d33682", "#6c71c4"],
};
const listAccentLabels = ["accentBlue", "accentTeal", "accentGreen", "accentAmber", "accentPink", "accentViolet"];

function listAccentControl(list, section) {
  const preferences = listPreferences.get(list.id);

  function options() {
    const { theme, palette } = document.documentElement.dataset;
    const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    const colors = listAccentColors[palette === "default" ? (dark ? "dark" : "light") : "solarized"];
    const choices = { "": { label: "accentNone", icon: accentSwatch("") } };
    colors.forEach((color, index) => {
      choices[color] = { label: listAccentLabels[index], icon: accentSwatch(color) };
    });
    const saved = preferences.accentColor;
    if (saved && !Object.hasOwn(choices, saved)) {
      choices[saved] = { label: "accentSaved", icon: accentSwatch(saved) };
    }
    return choices;
  }

  function showAccent() {
    const accent = preferences.accentColor;
    section.toggleAttribute("data-list-accent", Boolean(accent));
    if (accent) section.style.setProperty("--list-accent-color", accent);
    else section.style.removeProperty("--list-accent-color");
  }

  showAccent();
  return listPicker(list, "accent", "listAccentFor", options, () => preferences.accentColor ?? "", color => {
    if (color) preferences.accentColor = color;
    else delete preferences.accentColor;
    writePref(listPreferencesKey(list.id), preferences);
    showAccent();
  });
}

function accentSwatch(color) {
  return `<span class="accent-swatch" aria-hidden="true"${color ? ` style="--swatch-color: ${color}"` : ""}></span>`;
}

function listLayoutPicker(list, showLinks) {
  const preferences = listPreferences.get(list.id);
  const choices = Object.fromEntries(Object.entries(listLayouts).map(([key, { label, icon }]) => [
    key, { label, icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${icon}</svg>` },
  ]));
  const selected = () => preferences.showTiles ? "tiles" : preferences.thumbnailPosition;
  return listPicker(list, "layout", "listLayoutFor", () => choices, selected, layout => {
    const tiles = layout === "tiles";
    const tilesChanged = tiles !== preferences.showTiles;
    preferences.showTiles = tiles;
    if (!tiles) preferences.thumbnailPosition = layout;
    writePref(listPreferencesKey(list.id), preferences);
    if (tilesChanged) showLinks();
    filterLinks();
  });
}

function listPicker(list, type, name, choices, selected, apply) {
  const id = "list-" + type + "-" + list.id;
  const picker = element("div", "");
  picker.className = "list-picker";
  const trigger = element("button", "");
  trigger.className = "ui-button icon-button list-picker-trigger list-" + type + "-trigger";
  trigger.type = "button";
  trigger.id = id + "-trigger";
  trigger.dataset.i18nName = list.name;
  trigger.setAttribute("aria-haspopup", "menu");
  setTranslation(trigger, name, "aria-label");
  const menu = element("div", "");
  menu.className = "list-picker-menu";
  menu.id = id + "-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-labelledby", trigger.id);
  trigger.setAttribute("aria-controls", menu.id);
  const currentLabel = element("span", "");
  currentLabel.id = id + "-current";
  currentLabel.hidden = true;
  trigger.setAttribute("aria-describedby", currentLabel.id);
  picker.append(trigger, menu, currentLabel);

  function updateSelection() {
    const { label, icon } = choices()[selected()];
    trigger.innerHTML = icon;
    setTranslation(trigger, type === "accent" ? name : label, "title");
    setTranslation(currentLabel, label);
  }

  function setOpen(open) {
    menu.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
    if (!open) return;
    updateSelection();
    menu.replaceChildren();
    for (const [value, { label, icon }] of Object.entries(choices())) {
      const item = element("button", "");
      item.type = "button";
      item.tabIndex = -1;
      item.setAttribute("role", "menuitemradio");
      item.setAttribute("aria-checked", String(value === selected()));
      item.innerHTML = icon;
      item.append(setTranslation(element("span", ""), label));
      item.addEventListener("click", () => {
        apply(value);
        updateSelection();
        trigger.focus();
        setOpen(false);
      });
      menu.append(item);
    }
    menu.querySelector('[aria-checked="true"]').focus();
  }

  trigger.addEventListener("click", () => setOpen(menu.hidden));
  trigger.addEventListener("keydown", event => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    setOpen(true);
  });
  menu.addEventListener("keydown", event => {
    const items = [...menu.children];
    const index = items.indexOf(document.activeElement);
    switch (event.key) {
      case "Escape": trigger.focus(); setOpen(false); break;
      case "ArrowDown": items[(index + 1) % items.length].focus(); break;
      case "ArrowUp": items[(index - 1 + items.length) % items.length].focus(); break;
      case "Home": items[0].focus(); break;
      case "End": items.at(-1).focus(); break;
      default: return;
    }
    event.preventDefault();
  });
  picker.addEventListener("focusout", event => {
    if (event.relatedTarget && !picker.contains(event.relatedTarget)) setOpen(false);
  });
  picker.addEventListener("list-picker-dismiss", () => setOpen(false));
  updateSelection();
  setOpen(false);
  return picker;
}

document.addEventListener("click", event => {
  const trigger = sections.querySelector('.list-picker-trigger[aria-expanded="true"]');
  if (trigger && !trigger.parentElement.contains(event.target)) {
    trigger.parentElement.dispatchEvent(new Event("list-picker-dismiss"));
  }
}, { capture: true });

const searchSwitch = document.querySelector("#show-search");
const searchKey = "karakeep-start.search-visible.v1";
const queryKey = "karakeep-start.search-query.v1";

let pausedSearchQuery = "";

function refreshSearchControls() {
  clearSearch.hidden = search.disabled || search.value.length === 0;
  const message = search.disabled && !searchBox.hidden ? "searchPaused" : "";
  if (message !== (searchStatus.dataset.i18n ?? "")) setTranslation(searchStatus, message);
}

function showSearch(visible) {
  searchSwitch.checked = visible;
  searchBox.hidden = !visible;
  searchBox.parentElement.dataset.searchVisible = String(visible);
  if (!visible) {
    search.value = "";
    pausedSearchQuery = "";
    writePref(queryKey, "");
    filterLinks();
  }
  refreshSearchControls();
}

const savedQuery = readPref(queryKey, "");
search.value = typeof savedQuery === "string" ? savedQuery : "";
showSearch(readPref(searchKey, true) !== false);
searchSwitch.addEventListener("change", () => {
  showSearch(searchSwitch.checked);
  writePref(searchKey, searchSwitch.checked);
});

const columnButtons = [...document.querySelectorAll("[data-columns]")];
const columnsKey = "karakeep-start.list-columns.v1";

function setColumns(count) {
  page.style.setProperty("--max-list-columns", count);
  for (const button of columnButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.columns === count));
  }
}

const savedColumns = String(readPref(columnsKey, "1"));
setColumns(columnButtons.some(button => button.dataset.columns === savedColumns) ? savedColumns : "1");
for (const button of columnButtons) {
  button.addEventListener("click", () => {
    setColumns(button.dataset.columns);
    writePref(columnsKey, button.dataset.columns);
  });
}

const viewKey = "karakeep-start.view.v1";
function setView(view) {
  sections.dataset.view = view;
  for (const button of viewButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.view === view));
  }
}

setView(readPref(viewKey, "cards") === "list" ? "list" : "cards");
for (const button of viewButtons) {
  button.addEventListener("click", () => {
    setView(button.dataset.view);
    writePref(viewKey, button.dataset.view);
  });
}

const settingsKey = "karakeep-start.settings-open.v1";
const shownListsKey = "karakeep-start.shown-lists-expanded.v1";
const shownListsToggle = document.querySelector("#shown-lists-label");
const listChoices = document.querySelector("#list-choices");
const listSearch = document.querySelector("#list-search");
const noMatchingLists = document.querySelector("#no-matching-lists");

function showListChoices(expanded) {
  shownListsToggle.setAttribute("aria-expanded", String(expanded));
  listChoices.hidden = !expanded;
}

showListChoices(readPref(shownListsKey, true) !== false);
shownListsToggle.addEventListener("click", () => {
  const expanded = listChoices.hidden;
  showListChoices(expanded);
  writePref(shownListsKey, expanded);
});

function sortChoices() {
  const byName = new Intl.Collator(document.documentElement.lang, { sensitivity: "base" });
  const rows = [...choices.children];
  rows.sort((a, b) => byName.compare(a.dataset.name, b.dataset.name));
  for (const [index, row] of rows.entries()) {
    if (choices.children[index] !== row) choices.insertBefore(row, choices.children[index]);
  }
}

listSearch.addEventListener("input", () => {
  const term = listSearch.value.trim().toLowerCase();
  let hasMatch = false;
  for (const row of choices.children) {
    row.hidden = !row.dataset.name.toLowerCase().includes(term);
    hasMatch ||= !row.hidden;
  }
  choices.hidden = !hasMatch;
  noMatchingLists.hidden = hasMatch;
});

function showSettings(open) {
  settings.hidden = !open;
  settingsToggle.setAttribute("aria-expanded", String(open));
  if (!open) {
    listOptionsToggle.setAttribute("aria-pressed", "false");
    setOrdering(false);
  }
}

function setOrdering(active) {
  sections.dataset.ordering = String(active);
  orderToggle.setAttribute("aria-pressed", String(active));
  setTranslation(orderToggle, active ? "finishReorder" : "reorder", "title");
  if (search.disabled !== active) {
    if (active) {
      pausedSearchQuery = search.value;
      search.value = "";
      search.removeAttribute("aria-keyshortcuts");
    } else {
      search.value = pausedSearchQuery;
      pausedSearchQuery = "";
      search.setAttribute("aria-keyshortcuts", "/");
    }
    search.disabled = active;
    setTranslation(search, active ? "searchPaused" : "searchPlaceholder", "placeholder");
    setTranslation(search, active ? "searchPaused" : "search", "aria-label");
    setTranslation(search, active ? "searchPaused" : "searchShortcut", "title");
    refreshSearchControls();
  }
  filterLinks();
}

settingsToggle.addEventListener("click", () => {
  const open = settings.hidden;
  showSettings(open);
  writePref(settingsKey, open);
});
listOptionsToggle.addEventListener("click", () => {
  const active = listOptionsToggle.getAttribute("aria-pressed") !== "true";
  listOptionsToggle.setAttribute("aria-pressed", String(active));
  filterLinks();
});
orderToggle.addEventListener("click", () => setOrdering(sections.dataset.ordering !== "true"));

function ordered(items, key) {
  const saved = readPref(key, []);
  const position = new Map((Array.isArray(saved) ? saved : []).map((id, i) => [id, i]));
  return [...items].sort((a, b) =>
    (position.get(a.id) ?? Infinity) - (position.get(b.id) ?? Infinity));
}

function orderingControls(target, items, id, key, redraw, fullOrder = items) {
  const controls = element("span", "");
  controls.className = "order";
  const index = items.findIndex(item => item.id === id);
  function move(fromId, toId) {
    const order = items.map(item => item.id);
    const from = order.indexOf(fromId);
    const to = order.indexOf(toId);
    if (from < 0 || to < 0 || from === to) return;
    order.splice(from, 1);
    order.splice(to, 0, fromId);
    const visibleIds = new Set(order);
    let nextVisible = 0;
    writePref(key, fullOrder.map(item =>
      visibleIds.has(item.id) ? order[nextVisible++] : item.id));
    return redraw();
  }
  const handle = element("span", "⠿");
  handle.className = "handle";
  setTranslation(handle, "dragToReorder", "title");
  handle.draggable = true;
  handle.addEventListener("dragstart", event => {
    drag = { key, id };
    event.dataTransfer.setData("text/plain", id);
    event.dataTransfer.effectAllowed = "move";
  });
  handle.addEventListener("dragend", () => {
    drag = null;
    sections.querySelectorAll(".drop-target").forEach(node => node.classList.remove("drop-target"));
  });
  const arrows = element("span", "");
  arrows.className = "order-arrows";
  controls.append(arrows, handle);
  for (const [step, icon, label] of [[-1, "↑", "moveEarlier"], [1, "↓", "moveLater"]]) {
    const button = element("button", icon);
    button.className = "ui-button";
    button.type = "button";
    setTranslation(button, label, "aria-label");
    button.disabled = !items[index + step];
    button.addEventListener("click", () => {
      const restoreFocus = document.activeElement === button;
      const movedTarget = move(id, items[index + step].id);
      if (restoreFocus) {
        const updatedArrows = movedTarget?.querySelector(".order-arrows");
        const sameArrow = updatedArrows?.querySelector(`[data-i18n-aria-label="${label}"]:enabled`);
        (sameArrow ?? updatedArrows?.querySelector("button:enabled"))?.focus();
      }
    });
    arrows.append(button);
  }
  target.addEventListener("dragover", event => {
    if (drag?.key !== key || drag.id === id) return;
    event.preventDefault();
    target.classList.add("drop-target");
  });
  target.addEventListener("dragleave", event => {
    if (!target.contains(event.relatedTarget)) target.classList.remove("drop-target");
  });
  target.addEventListener("drop", event => {
    target.classList.remove("drop-target");
    if (drag?.key !== key) return;
    event.preventDefault();
    event.stopPropagation();
    const from = drag.id;
    drag = null;
    move(from, id);
  });
  return controls;
}

function thumbnail(link) {
  const fallback = () => {
    const node = element("span", "");
    node.className = "card-img-top thumb placeholder";
    node.setAttribute("aria-hidden", "true");
    return node;
  };
  if (!link.imageId) return fallback();
  const image = document.createElement("img");
  image.className = "card-img-top thumb";
  image.alt = "";
  image.loading = "lazy";
  image.addEventListener("error", () => image.replaceWith(fallback()), { once:true });
  image.src = example ? example.thumbnailUrl(link.imageId) : "/api/assets/" + encodeURIComponent(link.imageId);
  return image;
}

function tileIcon(link) {
  const initial = link.domain.replace(/^www\./, "").match(/[\p{L}\p{N}]/u)?.[0] ?? "?";
  const icon = element("span", initial.toUpperCase());
  icon.className = "tile-icon";
  icon.setAttribute("aria-hidden", "true");
  return icon;
}


function element(tag, label) {
  const node = document.createElement(tag);
  node.textContent = label;
  return node;
}

async function query(procedure, input) {
  if (example) return example.query(procedure, input);
  const params = new URLSearchParams({
    batch: "1",
    input: JSON.stringify({ 0: input === undefined
      ? { json: null, meta: { values: ["undefined"] } }
      : { json: input } }),
  });
  const response = await fetch("/api/trpc/" + procedure + "?" + params, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (response.status === 401 ||
      (response.redirected && new URL(response.url).pathname.startsWith("/signin"))) {
    throw localizedError("session", { signIn: true });
  }
  if (!response.headers.get("content-type")?.includes("json")) {
    throw localizedError("invalidJson");
  }
  const payload = await response.json();
  const item = Array.isArray(payload) ? payload[0] : payload;
  const error = item?.error?.json ?? item?.error;
  if (error) {
    if (error.data?.code === "UNAUTHORIZED") {
      throw localizedError("session", { signIn: true });
    }
    throw localizedError("requestError", {
      detail: error.message,
    });
  }
  if (!response.ok || !item?.result?.data?.json) {
    throw localizedError("unexpectedResponse");
  }
  return item.result.data.json;
}

function localizedError(messageKey, options = {}) {
  return Object.assign(new Error(messageKey), { messageKey, ...options });
}

const signInReturnFlag = "returningFromSignIn";

function signInUrl() {
  const returnUrl = new URL(window.location.href);
  returnUrl.searchParams.set(signInReturnFlag, "1");
  const redirectUrl = returnUrl.pathname + returnUrl.search + returnUrl.hash;
  return "/signin?" + new URLSearchParams({ redirectUrl });
}

function showError(target, error) {
  setTranslation(target, "");
  target.append(setTranslation(element("span", ""), error.messageKey || "loadError"));
  if (error.detail) target.append(" (" + error.detail + ")");
  if (error.signIn) {
    const link = setTranslation(element("a", ""), "signIn");
    link.href = signInUrl();
    target.append(" ", link);
  }
}

function savedSelection() {
  const value = readPref(storageKey, null);
  return Array.isArray(value) ? value : null;
}

async function loadLinks(listId) {
  const links = [];
  let cursor = null;
  const seenCursors = new Set();
  do {
    const page = await query("bookmarks.getBookmarks", {
      listId, cursor, limit: 100, includeContent: false,
    });
    if (!Array.isArray(page.bookmarks)) throw localizedError("invalidBookmarks");
    for (const bookmark of page.bookmarks) {
      if (typeof bookmark.content?.url !== "string") continue;
      try {
        const url = new URL(bookmark.content.url);
        if (!["https:", "http:"].includes(url.protocol)) continue;
        const assets = Array.isArray(bookmark.assets) ? bookmark.assets : [];
        const preview = assets.find(asset => asset.assetType === "bannerImage")
          ?? assets.find(asset => asset.assetType === "screenshot");
        links.push({
          id: bookmark.id,
          domain: url.hostname,
          imageId: bookmark.content.imageAssetId || preview?.id,
          title: bookmark.title || bookmark.content.title || url.hostname,
          url: url.href,
        });
      } catch {
        // Skip malformed URLs.
      }
    }
    cursor = page.nextCursor ?? null;
    if (cursor !== null) {
      const key = JSON.stringify(cursor);
      if (seenCursors.has(key)) throw localizedError("repeatedPage");
      seenCursors.add(key);
    }
  } while (cursor !== null);
  return links;
}

function getLinks(id) {
  if (!pending.has(id)) {
    pending.set(id, loadLinks(id).catch(error => {
      pending.delete(id);
      throw error;
    }));
  }
  return pending.get(id);
}

function filterLinks() {
  const ordering = sections.dataset.ordering === "true";
  const term = ordering ? "" : search.value.trim().toLowerCase();
  const terms = term ? term.split(/\s+/) : [];
  const editing = listOptionsToggle.getAttribute("aria-pressed") === "true";
  const listSections = sections.querySelectorAll("section");
  let hasMatch = false;
  let allLoaded = true;
  for (const section of listSections) {
    let listHasMatch = false;
    for (const row of section.querySelectorAll(".card")) {
      row.hidden = !terms.every(word => row.dataset.search.includes(word));
      listHasMatch ||= !row.hidden;
    }
    const loaded = section.dataset.bookmarkState === "loaded";
    hasMatch ||= listHasMatch;
    allLoaded &&= loaded;
    section.hidden = Boolean(term) && loaded && !listHasMatch && !editing;
    const { showTitle, collapsible, thumbnailPosition } = listPreferences.get(section.dataset.listId);
    section.dataset.thumbnails = thumbnailPosition;
    const canCollapse = (showTitle || editing) && collapsible;
    const titleButton = section.querySelector(".section-title");
    const collapseButton = section.querySelector(".section-collapse");
    const expanded = !canCollapse || Boolean(term) || ordering ||
      !collapsedLists.has(section.dataset.listId);
    const concealTitle = !showTitle && !editing && !ordering;
    titleButton.hidden = editing || !(canCollapse || (concealTitle && collapsible));
    collapseButton.hidden = !editing || !collapsible;
    section.querySelector(".section-label").hidden = !titleButton.hidden;
    const heading = titleButton.closest("h2");
    heading.toggleAttribute("data-concealed", concealTitle);
    heading.querySelector(".section-accessible-title").hidden = !concealTitle;
    heading.toggleAttribute("data-title-off", editing && !showTitle);
    section.querySelector(".section-karakeep-link")?.toggleAttribute("hidden", !editing);
    const options = section.querySelector(".section-options");
    if (!editing && !options.hidden) {
      for (const picker of options.querySelectorAll(".list-picker")) {
        picker.dispatchEvent(new Event("list-picker-dismiss"));
      }
    }
    options.hidden = !editing;
    section.querySelector(".section-content").hidden = !expanded;
    for (const button of [titleButton, collapseButton]) {
      button.setAttribute("aria-expanded", String(expanded));
      button.disabled = Boolean(term) || ordering;
    }
  }
  if (listSections.length) {
    const message = term && allLoaded && !hasMatch ? "noMatchingBookmarks" : "";
    if (message !== (status.dataset.i18n ?? "")) setTranslation(status, message);
  }
}

function render(lists, selected) {
  const version = ++renderVersion;
  const fullOrder = ordered(lists, sectionKey);
  const visible = fullOrder.filter(list => selected.has(list.id));
  sections.replaceChildren();
  setTranslation(status, visible.length ? "" : "pickList");
  for (const list of visible) {
    const section = element("section", "");
    section.dataset.listId = list.id;
    section.dataset.bookmarkState = "loading";
    const heading = element("div", "");
    heading.className = "section-head";
    const collapseButton = element("button", "");
    collapseButton.type = "button";
    collapseButton.className = "section-collapse";
    collapseButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6"/></svg>';
    const titleButton = collapseButton.cloneNode(true);
    titleButton.className = "section-title";
    titleButton.append(element("span", list.name));
    collapseButton.setAttribute("aria-label", list.name);
    function toggleCollapsed() {
      if (collapsedLists.has(list.id)) collapsedLists.delete(list.id);
      else collapsedLists.add(list.id);
      writePref(collapsedListsKey, [...collapsedLists]);
      filterLinks();
    }
    const headingTitle = element("h2", "");
    const plainTitle = element("span", list.name);
    plainTitle.className = "section-label";
    const accessibleTitle = element("span", list.name);
    accessibleTitle.className = "section-accessible-title";
    accessibleTitle.hidden = true;
    headingTitle.append(titleButton, plainTitle, accessibleTitle);
    heading.append(collapseButton, headingTitle);
    const options = element("div", "");
    options.className = "section-options";
    options.setAttribute("role", "group");
    options.dataset.i18nName = list.name;
    setTranslation(options, "settingsFor", "aria-label");
    options.append(
      listAccentControl(list, section),
      listLayoutPicker(list, showLinks),
      listOption(list, "showTitle", "title"),
      listOption(list, "collapsible", "collapsible"),
    );
    if (!example) {
      const link = element("a", "");
      link.className = "section-karakeep-link";
      link.href = "/dashboard/lists/" + encodeURIComponent(list.id);
      link.hidden = true;
      link.dataset.i18nName = list.name;
      link.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" fill-rule="evenodd" aria-hidden="true" focusable="false">
        <path d="M10 12.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-9a.5.5 0 0 1 .5-.5h8a.5.5 0 0 1 .5.5v2a.5.5 0 0 0 1 0v-2A1.5 1.5 0 0 0 9.5 2h-8A1.5 1.5 0 0 0 0 3.5v9A1.5 1.5 0 0 0 1.5 14h8a1.5 1.5 0 0 0 1.5-1.5v-2a.5.5 0 0 0-1 0z"/>
        <path d="M15.854 8.354a.5.5 0 0 0 0-.708l-3-3a.5.5 0 0 0-.708.708L14.293 7.5H5.5a.5.5 0 0 0 0 1h8.793l-2.147 2.146a.5.5 0 0 0 .708.708z"/>
      </svg>`;
      setTranslation(link, "openListInKarakeep", "aria-label");
      setTranslation(link, "openInKarakeep", "title");
      heading.append(link);
    }
    if (visible.length > 1) {
      heading.append(orderingControls(section, visible, list.id, sectionKey, () => {
        render(lists, selected);
        return sections.querySelector(`section[data-list-id="${CSS.escape(list.id)}"]`);
      }, fullOrder));
    }
    const content = setTranslation(element("div", ""), "loadingBookmarks");
    content.className = "section-content";
    content.id = "list-content-" + list.id;
    for (const button of [titleButton, collapseButton]) {
      button.setAttribute("aria-controls", content.id);
      button.addEventListener("click", toggleCollapsed);
    }
    section.append(heading, options, content);
    sections.append(section);
    let loadVersion = 0;
    showLinks();

    function showLinks(restoreFocus = false) {
      const request = ++loadVersion;
      const tiles = listPreferences.get(list.id).showTiles;
      section.dataset.view = tiles ? "tiles" : "";
      if (section.dataset.bookmarkState === "error") {
        section.dataset.bookmarkState = "loading";
        setTranslation(content, "loadingBookmarks");
      }
      if (restoreFocus) {
        content.tabIndex = -1;
        content.focus({ preventScroll: true });
      }
      getLinks(list.id).then(links => {
        if (version !== renderVersion || request !== loadVersion) return;
        if (links.length) renderLinks(links, tiles);
        else setTranslation(content, "emptyList");
        section.dataset.bookmarkState = "loaded";
        const focused = document.activeElement === content;
        filterLinks();
        if (focused && section.hidden) search.focus();
      }).catch(error => {
        if (version !== renderVersion || request !== loadVersion) return;
        showError(content, error);
        section.dataset.bookmarkState = "error";
        if (!error.signIn) {
          const retry = setTranslation(element("button", ""), "retry");
          retry.className = "ui-button list-retry";
          retry.type = "button";
          retry.dataset.i18nName = list.name;
          setTranslation(retry, "retryBookmarksFor", "aria-label");
          retry.addEventListener("click", () => {
            if (section.dataset.bookmarkState === "error") showLinks(document.activeElement === retry);
          });
          content.append(" ", retry);
          if (document.activeElement === content) retry.focus({ preventScroll: true });
        }
        filterLinks();
      });
    }

    function renderLinks(links, tiles, movedId) {
      const key = linkOrderPrefix + list.id;
      const items = ordered(links, key);
      const cards = element("div", "");
      cards.className = "cards";
      let movedCard;
      for (const link of items) {
        const card = element("article", "");
        if (link.id === movedId) movedCard = card;
        card.className = "card bookmark-card";
        card.dataset.search = (link.title + " " + link.url).toLowerCase();
        const anchor = element("a", "");
        anchor.className = "card-link";
        anchor.href = link.url;
        anchor.rel = "noopener";
        applyLinkTarget(anchor);
        const caption = element("span", "");
        caption.className = "card-body";
        const title = element("span", link.title);
        title.className = "card-title";
        title.title = link.title;
        caption.append(title);
        if (!tiles) {
          const domain = element("small", link.domain);
          domain.className = "domain";
          caption.append(domain);
        }
        anchor.append(tiles ? tileIcon(link) : thumbnail(link), caption);
        if (!tiles) {
          const compactIcon = tileIcon(link);
          compactIcon.classList.add("compact-bookmark-icon");
          anchor.prepend(compactIcon);
        }
        const actions = element("div", "");
        actions.className = "card-actions";
        actions.append(orderingControls(card, items, link.id, key, () => {
          const updatedCard = renderLinks(links, tiles, link.id);
          filterLinks();
          return updatedCard;
        }));
        card.append(anchor, actions);
        cards.append(card);
      }
      content.removeAttribute("data-i18n");
      content.replaceChildren(cards);
      return movedCard;
    }
  }
  filterLinks();
}

function init(lists) {
  const url = new URL(window.location.href);
  if (url.searchParams.has(signInReturnFlag)) {
    url.searchParams.delete(signInReturnFlag);
    history.replaceState(history.state, "", url);
  }
  if (!lists.length) {
    setTranslation(status, "createList");
    return;
  }
  const saved = savedSelection();
  const selected = new Set(saved ?? [lists[0].id]);
  const savedSettings = readPref(settingsKey, null);
  showSettings(typeof savedSettings === "boolean" ? savedSettings : !lists.some(list => selected.has(list.id)));
  document.querySelector("#toolbar").hidden = false;
  for (const list of lists) {
    listPreferences.set(list.id, readListPreferences(list.id));
    const label = element("label", "");
    label.className = "list-setting";
    const box = document.createElement("input");
    box.className = "setting-switch";
    box.type = "checkbox";
    box.setAttribute("role", "switch");
    box.setAttribute("aria-controls", "sections");
    box.value = list.id;
    box.checked = selected.has(list.id);
    box.addEventListener("change", () => {
      if (box.checked) selected.add(list.id);
      else selected.delete(list.id);
      writePref(storageKey, [...selected]);
      render(lists, selected);
    });
    label.append(element("span", list.name), box);
    const row = element("li", "");
    row.dataset.name = list.name;
    row.append(label);
    choices.append(row);
  }
  sortChoices();
  render(lists, selected);
}

const exportSettings = document.querySelector("#export-settings");
const importSettings = document.querySelector("#import-settings");
const settingsFile = document.querySelector("#settings-file");
const transferStatus = document.querySelector("#transfer-status");

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isIdList(value) {
  return Array.isArray(value) && value.every(id => typeof id === "string" && id.length > 0);
}

const transferablePreferences = new Map([
  [themeKey, value => themeModes.includes(value)],
  [paletteKey, value => [...paletteSelect.options].some(option => option.value === value)],
  [languageKey, value => languageButtons.some(button => button.dataset.language === value)],
  [linkTargetKey, value => ["current", "new"].includes(value)],
  [searchKey, value => typeof value === "boolean"],
  [columnsKey, value => columnButtons.some(button => button.dataset.columns === value)],
  [viewKey, value => ["list", "cards"].includes(value)],
  [storageKey, isIdList],
  [sectionKey, isIdList],
]);

function preferenceValidator(key) {
  if (transferablePreferences.has(key)) return transferablePreferences.get(key);
  if (key.startsWith(linkOrderPrefix) && key.length > linkOrderPrefix.length) return isIdList;
  if (key.startsWith(listPreferencesPrefix) && key.length > listPreferencesPrefix.length) {
    return value => isRecord(value) &&
      Object.keys(value).length === (Object.hasOwn(value, "accentColor") ? 5 : 4) &&
      (!Object.hasOwn(value, "accentColor") || isAccentColor(value.accentColor)) &&
      typeof value.showTitle === "boolean" && typeof value.collapsible === "boolean" &&
      typeof value.showTiles === "boolean" && ["left", "top", "off"].includes(value.thumbnailPosition);
  }
  return null;
}

function storedTransferableKeys() {
  const keys = [];
  for (let index = 0; index < localStorage.length; index++) {
    const name = localStorage.key(index);
    if (!name?.startsWith(preferencePrefix)) continue;
    const key = name.slice(preferencePrefix.length);
    if (preferenceValidator(key)) keys.push(key);
  }
  return keys;
}

exportSettings.addEventListener("click", () => {
  setTranslation(transferStatus, "");
  try {
    const preferences = {
      [themeKey]: document.documentElement.dataset.theme,
      [paletteKey]: paletteSelect.value,
      [languageKey]: languagePreference,
      [linkTargetKey]: linkTarget,
      [searchKey]: searchSwitch.checked,
      [columnsKey]: page.style.getPropertyValue("--max-list-columns"),
      [viewKey]: sections.dataset.view,
      [storageKey]: [...choices.querySelectorAll("input:checked")].map(box => box.value),
    };
    for (const key of storedTransferableKeys()) {
      if (Object.hasOwn(preferences, key)) continue;
      const value = key.startsWith(listPreferencesPrefix)
        ? readListPreferences(key.slice(listPreferencesPrefix.length)) : readPref(key, null);
      if (preferenceValidator(key)(value)) preferences[key] = value;
    }
    const contents = JSON.stringify({ version: 1, preferences }, null, 2) + "\n";
    const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
    const download = element("a", "");
    download.href = url;
    download.download = "karakeep-start-settings.json";
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    setTranslation(transferStatus, "settingsExportError");
  }
});

function replaceTransferablePreferences(entries) {
  const next = new Map(entries.map(([key, value]) => [key, JSON.stringify(value)]));
  const keys = new Set([...storedTransferableKeys(), ...next.keys()]);
  const before = new Map([...keys].map(key => [key, localStorage.getItem(preferencePrefix + key)]));
  function store(key, value) {
    if (value === null) localStorage.removeItem(preferencePrefix + key);
    else localStorage.setItem(preferencePrefix + key, value);
  }
  try {
    for (const key of keys) {
      if (!next.has(key)) store(key, null);
    }
    for (const [key, value] of next) store(key, value);
  } catch (error) {
    for (const key of next.keys()) store(key, null);
    for (const [key, value] of before) store(key, value);
    throw error;
  }
}

importSettings.addEventListener("click", () => settingsFile.click());
settingsFile.addEventListener("change", async () => {
  const file = settingsFile.files[0];
  settingsFile.value = "";
  if (!file) return;
  setTranslation(transferStatus, "");
  importSettings.disabled = true;
  try {
    let entries;
    try {
      const data = JSON.parse(await file.text());
      if (!isRecord(data) || data.version !== 1 || !isRecord(data.preferences) ||
          Object.keys(data).length !== 2) throw new Error();
      entries = Object.entries(data.preferences);
      if (!entries.length || !entries.every(([key, value]) => preferenceValidator(key)?.(value))) {
        throw new Error();
      }
    } catch {
      setTranslation(transferStatus, "invalidSettingsFile");
      return;
    }
    if (!window.confirm(translations[document.documentElement.lang].confirmSettingsImport)) return;
    replaceTransferablePreferences(entries);
    location.reload();
  } catch {
    setTranslation(transferStatus, "settingsImportError");
  } finally {
    importSettings.disabled = false;
  }
});

function updateSearch() {
  if (search.disabled) return;
  refreshSearchControls();
  writePref(queryKey, search.value);
  filterLinks();
}

document.addEventListener("keydown", event => {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey ||
      event.metaKey || event.shiftKey || search.disabled || !search.getClientRects().length) return;

  const target = event.target;
  if (event.key === "/") {
    if (target.isContentEditable || target.closest("input, textarea, select, [role=textbox], [role=combobox]")) return;
    event.preventDefault();
    search.focus();
    return;
  }

  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  if (target !== search && !target.matches("#sections .card-link")) return;

  const results = [...sections.querySelectorAll(".card-link")].filter(link => !link.closest("[hidden]"));
  if (!results.length) return;

  const index = results.indexOf(target);
  const previous = index < 0 ? results.at(-1) : results[index - 1] ?? search;
  const next = event.key === "ArrowUp" ? previous : results[index + 1] ?? target;
  event.preventDefault();
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: "nearest", inline: "nearest" });
});

search.addEventListener("input", updateSearch);
clearSearch.addEventListener("click", () => {
  if (search.disabled) return;
  search.value = "";
  updateSearch();
  search.focus();
});
async function loadDashboard(restoreFocus = false) {
  setTranslation(status, "loadingLists");
  if (restoreFocus) {
    status.tabIndex = -1;
    status.focus({ preventScroll: true });
  }

  let lists;
  try {
    ({ lists } = await query("lists.list"));
    if (!Array.isArray(lists)) throw localizedError("invalidLists");
    const statusHadFocus = document.activeElement === status;
    init(lists);
    if (statusHadFocus && lists.length) settingsToggle.focus({ preventScroll: true });
  } catch (error) {
    const returningFromSignIn = new URLSearchParams(window.location.search).has(signInReturnFlag);
    if (error.signIn && !returningFromSignIn) {
      window.location.replace(signInUrl());
      return;
    }

    showError(status, error);
    let action = status.querySelector("a");
    if (!error.signIn && !Array.isArray(lists)) {
      const retry = setTranslation(element("button", ""), "retry");
      retry.className = "ui-button list-retry";
      retry.type = "button";
      retry.addEventListener("click", () => {
        loadDashboard(document.activeElement === retry);
      }, { once: true });
      status.append(" ", retry);
      action = retry;
    }
    if (document.activeElement === status) action?.focus({ preventScroll: true });
  }
}

loadDashboard();
