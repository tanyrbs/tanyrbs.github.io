// Town map controller:
// 1. Syncs day/night across the top bar toggle, sidebar mini-map, and main map.
// 2. Mirrors hovered/focused/tapped building hotspots into the bottom status bar.
// Without JS the page stays readable on the day layer and every link works natively.

(() => {
  const surfaces = [...document.querySelectorAll("[data-map-surface]")];
  const toggles = [...document.querySelectorAll("[data-map-toggle]")];

  const readTime = () => {
    try {
      const current = localStorage.getItem("converging-map-time");
      if (current === "day" || current === "night") return current;
      if (current === null) {
        const legacy = localStorage.getItem("converging-town-theme");
        if (legacy === "day" || legacy === "night") return legacy;
      }
    } catch {
      // Private mode: fall through to default.
    }
    return "day";
  };

  let time = readTime();

  const paintTime = () => {
    const night = time === "night";
    surfaces.forEach((surface) => {
      surface.dataset.mapTime = time;
    });
    toggles.forEach((toggle) => {
      toggle.setAttribute("aria-pressed", String(night));
      toggle.setAttribute("aria-label", night ? "切换到白天地图" : "切换到夜间地图");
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
          localStorage.setItem("converging-map-time", time);
        } catch {
          // Private mode: toggle still works for this visit.
        }
      });
    });
  }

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
