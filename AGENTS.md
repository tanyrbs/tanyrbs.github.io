# AGENTS.md

Shared rules for every agent (Antigravity coordinator or dispatched DS/OpenCode workers) working in `tanyrbs.github.io` (Hugo blog + LaTeX-compiled notes).

## Repository Invariants

- **Never hand-edit generated directories**: `latex-out/`, `assets/notes/`, `static/notes/`, `content/notes/*/`, `public/`, and `resources/_gen/` are build artifacts rebuilt by scripts/CI. Edit source files under `latex/<slug>/`, `content/blog/`, `layouts/`, `assets/css/`, `assets/js/`, or `scripts/` instead.
- **Preserve LaTeX note metadata & engine**: Keep the leading `%!` comment header (`title`, `slug`, etc.) in `latex/<slug>/main.tex` intact. Chinese LaTeX notes compile via LuaLaTeX (`npm run notes`), not XeLaTeX/pdfLaTeX.
- **Windows PowerShell 5.1 shell**: Quote paths containing spaces, chain commands with `;` (not `&&`/`||`), and pass multiline text via files (`--spec-file`, `--body-file`) rather than heredocs.

## Antigravity vs DS Orchestration Boundaries

Follow the global quota-first skill (`~/.gemini/config/skills/ds-orchestration/SKILL.md`) with these repo-specific boundaries:

- **Direct Antigravity (skip DS)**:
  - Small edits (≤3 files, <150 lines) across templates, CSS, JS, `hugo.toml`, or Markdown.
  - Tricky Hugo / LuaLaTeX / KaTeX build debugging with unclear root cause.
  - Blog/note prose polishing, visual/aesthetic layout tuning, or subjective copy edits.
- **Dispatch DS (`opencode/deepseek-v4-pro` / `flash`)**:
  - Multi-file template/CSS/JS refactors, batch Markdown/frontmatter migrations, new `scripts/**/*.mjs` utilities, or bulk LaTeX structural edits.
  - Unfamiliar module reconnaissance or large-diff pre-review (`opencode/deepseek-v4.1-flash`, read-only).

## Deterministic L1 Gate & Tiered Sign-Off

- **L1 Gate commands** (DS MUST pass locally before `worker_done`; never wake Antigravity on red checks):
  - Default (templates / CSS / JS / `hugo.toml` / Markdown / `scripts/*.mjs`): `npm run verify`
  - Search/indexing changes: `npm run verify:full`
  - LaTeX notes (`latex/<slug>/`): `node scripts/verify.mjs --notes` when local TeX Live is installed; otherwise `npm run verify` and note CI-only LaTeX compilation.
- **Tiered Antigravity Sign-Off**:
  - **Tier 1 (Gate-Trusted)**: CSS, Markdown posts, routine template/UI adjustments → verify clean `git diff --stat` + `L1 VERIFY: PASS`; skip line-by-line diff reading.
  - **Tier 2 (Targeted Review)**: `scripts/latex/*.mjs`, `hugo.toml`, `.github/workflows/*`, or >5 files → inspect only pipeline/config/contract hunks (optionally run `deepseek-v4.1-flash` diff pre-review when >300 lines).
- **Rework cap**: Max **1** automatic rework round; if still RED, Antigravity takes over directly.
