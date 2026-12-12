const navToggle = document.querySelector("[data-nav-toggle]");
const sidebar = document.querySelector("#site-sidebar");

if (navToggle && sidebar) {
  navToggle.addEventListener("click", () => {
    const isOpen = sidebar.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  window.matchMedia("(min-width: 961px)").addEventListener("change", () => {
    sidebar.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
  });
}

// 文章页侧栏：目录 / 关于 两个标签
const tabsBox = document.querySelector("[data-sidebar-tabs]");

if (tabsBox) {
  const tabs = tabsBox.querySelectorAll("[data-tab]");
  const panes = tabsBox.querySelectorAll("[data-pane]");

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const name = tab.dataset.tab;
      tabs.forEach((item) => {
        const on = item === tab;
        item.classList.toggle("is-active", on);
        item.setAttribute("aria-selected", String(on));
      });
      panes.forEach((pane) => {
        const on = pane.dataset.pane === name;
        pane.classList.toggle("is-active", on);
        pane.hidden = !on;
      });
    });
  });

  // 阅读进度
  const bar = tabsBox.querySelector("[data-progress-bar]");
  const label = tabsBox.querySelector("[data-progress-label]");
  const content = document.querySelector(".article-content");

  if (bar && label && content) {
    const update = () => {
      const rect = content.getBoundingClientRect();
      const scrollable = content.offsetHeight - window.innerHeight;
      const passed = -rect.top;
      const percent = scrollable > 200 ? (passed / scrollable) * 100 : 0;
      const clamped = Math.max(0, Math.min(100, percent));
      bar.style.width = clamped + "%";
      label.textContent = Math.round(clamped) + "%";
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
  }

  // 目录滚动高亮
  const tocLinks = [...tabsBox.querySelectorAll(".sidebar-toc a[href^='#']")];
  const tocItems = tocLinks
    .map((link) => {
      const raw = link.getAttribute("href").slice(1);
      let el = document.getElementById(raw);
      if (!el) {
        try { el = document.getElementById(decodeURIComponent(raw)); } catch {}
      }
      return el ? { link, el } : null;
    })
    .filter(Boolean);

  if (tocItems.length) {
    const syncToc = () => {
      let current = tocItems[0];
      for (const item of tocItems) {
        if (item.el.getBoundingClientRect().top <= 120) current = item;
      }
      tocItems.forEach((item) => item.link.classList.toggle("is-active", item === current));
    };
    syncToc();
    window.addEventListener("scroll", syncToc, { passive: true });
  }
}

// 文章头部的小统计：字数、公式数（客户端算，兼容 Markdown 和 LaTeX 笔记）
const articleBody = document.querySelector(".article-content");
const wordCountEl = document.querySelector("[data-word-count]");
const eqCountEl = document.querySelector("[data-eq-count]");
const eqItemEl = document.querySelector("[data-eq-item]");
const readMinutesEl = document.querySelector("[data-read-minutes]");

if (articleBody) {
  const clone = articleBody.cloneNode(true);
  clone.querySelectorAll("pre, code, .katex, script, style, .toc").forEach((el) => el.remove());
  const characters = (clone.textContent || "").replace(/\s+/g, "").length;
  const number = new Intl.NumberFormat("zh-CN");

  if (wordCountEl && characters) {
    wordCountEl.textContent = number.format(characters);
  }

  if (readMinutesEl && characters) {
    readMinutesEl.textContent = String(Math.max(1, Math.ceil(characters / 400)));
  }

  if (eqCountEl && eqItemEl) {
    const equations = articleBody.querySelectorAll(".katex-display, .math-block").length;
    if (equations) {
      eqCountEl.textContent = String(equations);
      eqItemEl.hidden = false;
    }
  }
}
