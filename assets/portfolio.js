(() => {
  "use strict";
  const root = document.documentElement;
  root.classList.add("js");
  const themeSwitch = document.querySelector(".theme-switch");
  const themeButtons = [...document.querySelectorAll("[data-theme-choice]")];
  function setTheme(theme) {
    root.dataset.theme = theme;
    themeButtons.forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.themeChoice === theme),
      ),
    );
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#14211e" : "#f6f5f0");
  }
  setTheme(root.dataset.theme || "light");
  if (themeSwitch) themeSwitch.hidden = false;
  themeButtons.forEach((button) =>
    button.addEventListener("click", () => {
      const theme = button.dataset.themeChoice;
      setTheme(theme);
      try {
        localStorage.setItem("jh-portfolio-theme", theme);
      } catch {}
      try {
        const url = new URL(location.href);
        url.searchParams.set("theme", theme === "dark" ? "night" : "day");
        history.replaceState(null, "", url);
      } catch {
        /* Theme also works when opened as a local file. */
      }
    }),
  );
  const menu = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".primary-nav");
  function closeMenu() {
    menu?.setAttribute("aria-expanded", "false");
    nav?.classList.remove("is-open");
  }
  menu?.addEventListener("click", () => {
    const expanded = menu.getAttribute("aria-expanded") === "true";
    menu.setAttribute("aria-expanded", String(!expanded));
    nav?.classList.toggle("is-open", !expanded);
  });
  nav
    ?.querySelectorAll("a")
    .forEach((link) => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      menu?.getAttribute("aria-expanded") === "true"
    ) {
      closeMenu();
      menu.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".site-header")) closeMenu();
  });
  window
    .matchMedia("(min-width: 1101px)")
    .addEventListener("change", (event) => {
      if (event.matches) closeMenu();
    });
  const filters = document.querySelector(".filter-bar");
  const projects = [...document.querySelectorAll(".project[data-category]")];
  if (filters && projects.length) {
    filters.hidden = false;
    filters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      filters.querySelectorAll("button").forEach((item) => {
        item.classList.toggle("is-active", item === button);
        item.setAttribute("aria-pressed", String(item === button));
      });
      let visible = 0;
      projects.forEach((project) => {
        const show =
          button.dataset.filter === "all" ||
          project.dataset.category.split(" ").includes(button.dataset.filter);
        project.hidden = !show;
        if (show) visible++;
      });
      document.getElementById("filter-status").textContent =
        `${visible} projects shown.`;
    });
  }
  const sectionLinks = [
    ...document.querySelectorAll('.primary-nav a[href^="#"]'),
  ];
  if ("IntersectionObserver" in window && sectionLinks.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          sectionLinks.forEach((link) => {
            const active = link.hash === `#${entry.target.id}`;
            link.classList.toggle("is-current", active);
            if (active) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
          });
        });
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 },
    );
    sectionLinks.forEach((link) => {
      const section = document.querySelector(link.hash);
      if (section) observer.observe(section);
    });
  }
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });
})();
