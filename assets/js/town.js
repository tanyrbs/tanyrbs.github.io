// Front page: switch the map between day and night, and mirror the hovered
// building into the single-line status bar under the map. Without JS the page
// keeps the day layer and every hotspot is still a plain link.

(() => {
  const card = document.querySelector("[data-home-map]");
  if (!card) return;

  const frame = card.querySelector(".home-map-frame");
  const toggle = card.querySelector("[data-map-toggle]");
  const toggleIcon = card.querySelector("[data-map-icon]");
  const toggleLabel = card.querySelector("[data-map-label]");

  // ------------------------------------------------------------
  // Day / night. Only the map layer changes; the paper shell stays.
  // ------------------------------------------------------------
  const readTime = () => {
    try {
      const current = localStorage.getItem("converging-map-time");
      if (current === "day" || current === "night") return current;
      if (current === null) {
        const legacy = localStorage.getItem("converging-town-theme");
        if (legacy === "day" || legacy === "night") return legacy;
      }
    } catch {
      // Private mode: fall through to the default.
    }
    return "day";
  };

  let time = readTime();

  const paintTime = () => {
    card.dataset.mapTime = time;
    if (toggle) toggle.setAttribute("aria-pressed", String(time === "night"));
    if (toggleIcon) toggleIcon.textContent = time === "night" ? "☾" : "☀";
    if (toggleLabel) toggleLabel.textContent = time === "night" ? "夜间" : "白天";
  };

  paintTime();

  if (toggle) {
    toggle.addEventListener("click", () => {
      time = time === "night" ? "day" : "night";
      paintTime();
      try {
        localStorage.setItem("converging-map-time", time);
      } catch {
        // Private mode: the toggle still works for this visit.
      }
    });
  }

  // ------------------------------------------------------------
  // Status bar. Hover, focus, or the first tap on a hotspot previews
  // the series; leaving the map restores the default copy.
  // ------------------------------------------------------------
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
      // Pointer and touch focus is handled by the click flow below; only
      // keyboard focus should preview. :focus-visible keeps that split.
      if (spot.matches(":focus-visible")) select(spot);
    });

    // Arrow keys walk the hotspots; Enter follows the link as usual.
    spot.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const step = event.key === "ArrowRight" ? 1 : -1;
      const next = spots[(spots.indexOf(spot) + step + spots.length) % spots.length];
      next.focus();
    });

    // Touch screens have no hover: the first tap previews the hotspot,
    // a second tap follows the link.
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

  // A click on blank map or page chrome drops the preview.
  document.addEventListener("click", (event) => {
    if (!selected) return;
    const target = event.target;
    if (target instanceof Element && target.closest("[data-map-spot]")) return;
    clear();
  });
})();
