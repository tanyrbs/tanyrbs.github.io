#!/usr/bin/env node
// L1 deterministic verification gate for tanyrbs.github.io
// Usage: node scripts/verify.mjs [--search] [--notes]
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, "..")
const args = new Set(process.argv.slice(2))
const runSearch = args.has("--search")
const runNotes = args.has("--notes")

const FORBIDDEN_PREFIXES = [
  "latex-out/",
  "assets/notes/",
  "static/notes/",
  "public/",
  "resources/_gen/",
  "secret-src/",
]

const failures = []

function step(name, fn) {
  try {
    const detail = fn()
    console.log(`[PASS] ${name}${detail ? ` — ${detail}` : ""}`)
  } catch (err) {
    const msg = err?.message || String(err)
    console.error(`[FAIL] ${name} — ${msg}`)
    failures.push({ name, msg })
  }
}

function collectMjs(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...collectMjs(full))
    else if (entry.name.endsWith(".mjs")) out.push(full)
  }
  return out
}

function isForbiddenPath(relPath) {
  const norm = relPath.replace(/\\/g, "/")
  if (FORBIDDEN_PREFIXES.some((p) => norm.startsWith(p))) return true
  if (/^content\/notes\/[^/]+\//.test(norm)) return true
  return false
}

// 1. Check JS syntax across scripts/**/*.mjs
step("scripts syntax", () => {
  const files = collectMjs(path.join(ROOT, "scripts"))
  for (const file of files) {
    execFileSync(process.execPath, ["--check", file], { cwd: ROOT, stdio: "pipe" })
  }
  return `${files.length} .mjs file(s)`
})

// 2. Check leading %! metadata headers in latex/*/main.tex
step("latex %! headers", () => {
  const latexRoot = path.join(ROOT, "latex")
  if (!fs.existsSync(latexRoot)) return "no latex/ dir"
  const dirs = fs.readdirSync(latexRoot, { withFileTypes: true }).filter((d) => d.isDirectory())
  const bad = []
  let checked = 0
  for (const d of dirs) {
    const mainTex = path.join(latexRoot, d.name, "main.tex")
    if (!fs.existsSync(mainTex)) continue
    checked++
    const content = fs.readFileSync(mainTex, "utf8").replace(/^\uFEFF/, "")
    const lines = content.split(/\r?\n/)
    const meta = {}
    for (const line of lines) {
      const m = line.match(/^%\s*!\s*([a-zA-Z]+)\s*:\s*(.+)$/)
      if (m) meta[m[1].toLowerCase()] = m[2].trim()
      if (line.trim() === "\\begin{document}") break
    }
    if (!meta.title || !meta.slug) {
      bad.push(`${d.name} (missing ${!meta.title ? "title" : ""}${!meta.title && !meta.slug ? "/" : ""}${!meta.slug ? "slug" : ""})`)
    }
  }
  if (bad.length > 0) throw new Error(`invalid %! header in: ${bad.join(", ")}`)
  return `${checked} note(s)`
})

// 3. Check git changes do not touch forbidden generated directories
step("generated-dir boundary", () => {
  const gitOpts = { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
  const tracked = execFileSync("git", ["-c", "core.safecrlf=false", "diff", "--name-only"], gitOpts)
  const staged = execFileSync("git", ["-c", "core.safecrlf=false", "diff", "--cached", "--name-only"], gitOpts)
  const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], gitOpts)
  const all = [...new Set(`${tracked}\n${staged}\n${untracked}`.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))]
  const bad = all.filter(isForbiddenPath)
  if (bad.length > 0) throw new Error(`forbidden generated path(s) modified: ${bad.join(", ")}`)
  return `${all.length} changed/untracked path(s), 0 forbidden`
})

// 4. Optional LaTeX notes build (--notes)
if (runNotes) {
  step("latex notes build", () => {
    execFileSync(process.execPath, [path.join(ROOT, "scripts", "latex", "compile.mjs")], { cwd: ROOT, stdio: "inherit" })
    execFileSync(process.execPath, [path.join(ROOT, "scripts", "latex", "postprocess.mjs")], { cwd: ROOT, stdio: "inherit" })
    return "compile + postprocess ok"
  })
}

// 5. Hugo production build
step("hugo site build", () => {
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "hugo.mjs"), "--minify", "--gc"], {
    cwd: ROOT,
    stdio: "pipe",
  })
  return "hugo --minify --gc ok"
})

// 6. Optional Pagefind search index (--search)
if (runSearch) {
  step("pagefind search index", () => {
    const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm"
    execFileSync(npmCmd, ["run", "search"], { cwd: ROOT, stdio: "pipe", shell: process.platform === "win32" })
    return "pagefind ok"
  })
}

if (failures.length > 0) {
  console.error(`\nL1 VERIFY: FAIL (${failures.length} check(s) failed)`)
  process.exit(1)
}

console.log("\nL1 VERIFY: PASS")
