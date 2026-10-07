// Apply the requested or remembered theme before the page is painted.
(() => {
  const aliases = { day: "light", night: "dark", light: "light", dark: "dark" };
  const requested = aliases[new URLSearchParams(location.search).get("theme")];
  let remembered;
  try {
    remembered = localStorage.getItem("jh-portfolio-theme");
  } catch {}
  const theme =
    requested ||
    (remembered === "light" || remembered === "dark"
      ? remembered
      : matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light");
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#14211e" : "#f6f5f0");
  if (requested) {
    try {
      localStorage.setItem("jh-portfolio-theme", theme);
    } catch {}
  }
})();
