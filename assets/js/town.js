// Front page: turn the houses into a little game menu.
// The dialog is a normal DOM node, so it stays readable when JS is off.

(() => {
  // ------------------------------------------------------------
  // Day / night. Day is the default; the choice is remembered.
  // ------------------------------------------------------------
  const root = document.documentElement;
  const themeToggle = document.querySelector("[data-theme-toggle]");
  const themeIcon = document.querySelector("[data-theme-icon]");
  const themeLabel = document.querySelector("[data-theme-label]");
  const phase = document.querySelector("[data-town-phase]");

  const readTheme = () => {
    try {
      return localStorage.getItem("converging-town-theme");
    } catch {
      return null;
    }
  };

  const paintTheme = () => {
    const night = root.dataset.townTheme === "night";
    if (themeIcon) themeIcon.textContent = night ? "☾" : "☀";
    if (themeLabel) themeLabel.textContent = night ? "夜间" : "白天";
    if (phase) phase.textContent = night ? "NIGHT" : "DAY";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", night ? "#0a1225" : "#86ccef");
    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", String(night));
      themeToggle.setAttribute("aria-label", night ? "切换到白天" : "切换到夜间");
    }
  };

  const savedTheme = readTheme();
  if (savedTheme === "day" || savedTheme === "night") {
    root.dataset.townTheme = savedTheme;
  }
  paintTheme();

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const next = root.dataset.townTheme === "night" ? "day" : "night";
      root.dataset.townTheme = next;
      paintTheme();
      try {
        localStorage.setItem("converging-town-theme", next);
      } catch {
        // Private mode: the toggle still works for this visit.
      }
    });
  }

  const town = document.querySelector("[data-town]");
  if (!town) return;

  const dialog = town.querySelector("[data-town-dialog]");
  const kicker = town.querySelector("[data-town-kicker]");
  const title = town.querySelector("[data-town-title]");
  const text = town.querySelector("[data-town-text]");
  const link = town.querySelector("[data-town-link]");
  const closeButton = town.querySelector("[data-town-close]");
  const houses = [...town.querySelectorAll("[data-town-house]")];
  const sheet = window.matchMedia("(max-width: 900px)");
  if (!dialog || !kicker || !title || !text || !link || !houses.length) return;

  const initial = {
    kicker: kicker.textContent,
    title: title.textContent,
    text: text.textContent,
    label: link.textContent,
    href: link.getAttribute("href"),
  };

  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
  let selected = null;

  const paint = (house) => {
    if (!house) {
      kicker.textContent = initial.kicker;
      title.textContent = initial.title;
      text.textContent = initial.text;
      link.textContent = initial.label;
      link.setAttribute("href", initial.href);
      return;
    }

    kicker.textContent = house.dataset.kicker || initial.kicker;
    title.textContent = house.dataset.title || initial.title;
    text.textContent = house.dataset.text || initial.text;
    link.textContent = house.dataset.linkLabel || initial.label;
    link.setAttribute("href", house.dataset.linkHref || initial.href);
  };

  const select = (house) => {
    houses.forEach((item) => item.classList.toggle("is-selected", item === house));
    selected = house;
    paint(house);
    if (sheet.matches) {
      dialog.classList.toggle("is-open", Boolean(house));
    }
  };

  houses.forEach((house) => {
    house.addEventListener("mouseenter", () => {
      if (canHover.matches) select(house);
    });

    house.addEventListener("focus", () => select(house));

    // Arrow keys walk down the street, Enter opens the house.
    house.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const step = event.key === "ArrowRight" ? 1 : -1;
      const next = houses[(houses.indexOf(house) + step + houses.length) % houses.length];
      next.focus();
      next.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    });

    house.addEventListener("click", (event) => {
      const planned = house.classList.contains("town-house-planned");

      if (planned) {
        event.preventDefault();
        select(house);
        return;
      }

      // Touch screens have no hover, so the first tap opens the dialog and
      // the second tap follows the link. Mouse and keyboard go straight in.
      if (!canHover.matches && selected !== house) {
        event.preventDefault();
        select(house);
        return;
      }

      // Same-house tap already selected: let the browser navigate.
    });
  });

  // A tap elsewhere clears the selection so the next tap opens a dialog again.
  document.addEventListener("click", (event) => {
    if (selected && !event.target.closest("[data-town-house], [data-town-dialog]")) {
      select(null);
    }
  });

  if (closeButton) {
    closeButton.addEventListener("click", () => {
      const last = selected;
      select(null);
      if (last) last.focus();
    });
  }

  // Keep focus rings in sync when tabbing out of the street.
  town.addEventListener("focusout", (event) => {
    if (!town.contains(event.relatedTarget)) {
      houses.forEach((house) => house.classList.remove("is-selected"));
      selected = null;
      paint(null);
    }
  });

  // ------------------------------------------------------------
  // Street paging. The row grows with the number of series, so the
  // edges get arrow buttons whenever the street is wider than the screen.
  // ------------------------------------------------------------
  const stage = town.querySelector("[data-town-stage]");
  const prev = town.querySelector("[data-town-prev]");
  const next = town.querySelector("[data-town-next]");

  if (stage && prev && next) {
    const syncArrows = () => {
      const max = stage.scrollWidth - stage.clientWidth;
      if (max < 8) {
        prev.hidden = true;
        next.hidden = true;
        return;
      }
      prev.hidden = stage.scrollLeft <= 4;
      next.hidden = stage.scrollLeft >= max - 4;
    };

    const page = (direction) => {
      stage.scrollBy({ left: direction * Math.max(280, stage.clientWidth * 0.8), behavior: "smooth" });
    };

    prev.addEventListener("click", () => page(-1));
    next.addEventListener("click", () => page(1));
    stage.addEventListener("scroll", syncArrows, { passive: true });
    window.addEventListener("resize", syncArrows);
    syncArrows();
  }

  // Back to top links
  document.querySelectorAll("[data-back-to-top]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
})();
