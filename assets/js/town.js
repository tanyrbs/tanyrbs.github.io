// Site theme controller:
// 1. Follows the browser/OS colour scheme by default, and switches day/night
//    live when the system preference changes, until the visitor picks by hand.
// 2. Syncs day/night across the whole site and every map surface.
// 3. Mirrors hovered/focused/tapped building hotspots into the bottom status bar.
// Without JS the page stays readable on the day layer and every link works natively.

(() => {
  const STORAGE_KEY = "converging-site-theme";
  const surfaces = [...document.querySelectorAll("[data-map-surface]")];
  const toggles = [...document.querySelectorAll("[data-map-toggle]")];
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  const readStored = () => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
        || localStorage.getItem("converging-map-time")
        || localStorage.getItem("converging-town-theme");
      if (stored === "day" || stored === "night") return stored;
    } catch {
      // Private mode: nothing is persisted.
    }
    return null;
  };

  const readTime = () => {
    // The inline script in <head> already resolved precedence; trust it.
    const initial = document.documentElement.dataset.theme;
    if (initial === "day" || initial === "night") return initial;
    return readStored() || (darkQuery.matches ? "night" : "day");
  };

  let time = readTime();

  const paintTime = () => {
    const night = time === "night";
    document.documentElement.dataset.theme = time;
    document.documentElement.style.colorScheme = night ? "dark" : "light";
    const color = document.querySelector('meta[name="theme-color"]');
    if (color) color.setAttribute("content", night ? "#0b121d" : "#eee7d7");

    surfaces.forEach((surface) => {
      surface.dataset.mapTime = time;
    });
    toggles.forEach((toggle) => {
      toggle.setAttribute("aria-pressed", String(night));
      toggle.setAttribute("aria-label", night ? "切换到白天模式" : "切换到夜间模式");
      const icon = toggle.querySelector("[data-map-icon]");
      const label = toggle.querySelector("[data-map-label]");
      if (icon) icon.textContent = night ? "☾" : "☀";
      if (label) label.textContent = night ? "夜间" : "白天";
    });
  };

  if (surfaces.length || toggles.length) {
    paintTime();
    toggles.forEach((toggle) => {
      toggle.addEventListener("click", () => {
        time = time === "night" ? "day" : "night";
        paintTime();
        try {
          localStorage.setItem(STORAGE_KEY, time);
        } catch {
          // Private mode: toggle still works for this visit.
        }
      });
    });
  }

  // Follow the OS/browser colour scheme live, until the visitor picks a theme
  // with the toggle (an explicit choice always wins over the system setting).
  const followSystemScheme = (event) => {
    if (readStored()) return;
    time = event.matches ? "night" : "day";
    paintTime();
  };

  if (typeof darkQuery.addEventListener === "function") {
    darkQuery.addEventListener("change", followSystemScheme);
  } else if (typeof darkQuery.addListener === "function") {
    darkQuery.addListener(followSystemScheme);
  }

  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    if (event.newValue !== "day" && event.newValue !== "night") return;
    time = event.newValue;
    paintTime();
  });

  const card = document.querySelector("[data-home-map]");
  if (!card) return;

  const frame = card.querySelector(".home-map-frame");
  const statusTitle = card.querySelector("[data-map-title]");
  const statusDetail = card.querySelector("[data-map-detail]");
  const statusLink = card.querySelector("[data-map-link]");
  const statusCta = card.querySelector("[data-map-cta]");
  if (!statusTitle || !statusDetail || !statusLink || !statusCta) return;

  const initial = {
    title: statusTitle.textContent,
    detail: statusDetail.textContent,
    cta: statusCta.textContent,
    href: statusLink.getAttribute("href"),
  };

  const spots = [...card.querySelectorAll("[data-map-spot]")];
  if (!spots.length) return;

  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
  let selected = null;

  const paint = (spot) => {
    if (!spot) {
      statusTitle.textContent = initial.title;
      statusDetail.textContent = initial.detail;
      statusCta.textContent = initial.cta;
      statusLink.setAttribute("href", initial.href);
      return;
    }

    statusTitle.textContent = spot.dataset.title || initial.title;
    statusDetail.textContent = spot.dataset.detail || initial.detail;
    statusCta.textContent = spot.dataset.cta || initial.cta;
    statusLink.setAttribute("href", spot.dataset.href || initial.href);
  };

  const select = (spot) => {
    selected = spot;
    spots.forEach((item) => item.classList.toggle("is-selected", item === spot));
    paint(spot);
  };

  const clear = () => {
    if (!selected) return;
    select(null);
  };

  spots.forEach((spot) => {
    spot.addEventListener("mouseenter", () => {
      if (canHover.matches) select(spot);
    });

    spot.addEventListener("focus", () => {
      if (spot.matches(":focus-visible")) select(spot);
    });

    spot.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const step = event.key === "ArrowRight" ? 1 : -1;
      const next = spots[(spots.indexOf(spot) + step + spots.length) % spots.length];
      next.focus();
    });

    spot.addEventListener("click", (event) => {
      if (canHover.matches) return;
      if (selected !== spot) {
        event.preventDefault();
        select(spot);
      }
    });
  });

  if (frame) {
    frame.addEventListener("mouseleave", () => {
      if (canHover.matches) clear();
    });
  }

  card.addEventListener("focusout", (event) => {
    if (!card.contains(event.relatedTarget)) clear();
  });

  document.addEventListener("click", (event) => {
    if (!selected) return;
    const target = event.target;
    if (target instanceof Element && target.closest("[data-map-spot]")) return;
    clear();
  });
})();
