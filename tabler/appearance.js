// Set the Tabler theme before loading styles to avoid flashing the light theme.
(() => {
  const media = matchMedia("(prefers-color-scheme: dark)");
  let choice;
  function applyAppearance() {
    const explicit = choice === "light" || choice === "dark";
    document.documentElement.dataset.bsTheme = explicit ? choice : media.matches ? "dark" : "light";
  }
  media.addEventListener("change", applyAppearance);
  document.addEventListener("tabler-appearance-change", event => {
    choice = event.detail;
    applyAppearance();
  });
  try { choice = localStorage.getItem("karakeep-start.tabler.appearance"); }
  catch { /* Use the system theme if storage is unavailable. */ }
  applyAppearance();
})();
