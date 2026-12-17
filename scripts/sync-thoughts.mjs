#!/usr/bin/env node
// Sync appended entries from the local Obsidian "随想" inbox note.
// Entries without a 私密 tag are prepended (newest first) to content/blog/thoughts.md.
// Entries tagged 私密 are prepended to the local, gitignored secret-src/suixiang.md,
// then static/secret/vault.json is re-sealed. Only new entries are added.
//
// Usage:
//   node scripts/sync-thoughts.mjs [--source <path>] [--push] [--debounce <seconds>] [--quiet]
//   npm run thoughts:sync -- --push

import crypto from "node:crypto"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, "..")
const DEFAULT_SOURCE = process.env.THOUGHTS_SOURCE || "D:\\01_kownledge\\Obsidian\\00_收件箱\\随想.md"
const PUBLIC_NOTE = path.join(ROOT, "content", "blog", "thoughts.md")
const PRIVATE_NOTE = path.join(ROOT, "secret-src", "suixiang.md")
const IGNORE_FILE = path.join(ROOT, "secret-src", "thoughts-ignore.json")
const SEAL_SCRIPT = path.join(ROOT, "scripts", "secret", "seal.mjs")
const VERIFY_SCRIPT = path.join(ROOT, "scripts", "verify.mjs")

function parseArgs(argv) {
  let source = DEFAULT_SOURCE
  let push = false
  let debounce = 0
  let quiet = false
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--source" && argv[i + 1]) source = path.resolve(argv[++i])
    else if (argv[i] === "--push") push = true
    else if (argv[i] === "--debounce" && argv[i + 1]) debounce = Math.max(0, Number(argv[++i]) || 0)
    else if (argv[i] === "--quiet") quiet = true
  }
  return { source, push, debounce, quiet }
}

function normalizeText(text) {
  return String(text).replace(/\r\n?/g, "\n").replace(/\s+/g, " ").trim()
}

function entryKey(dateLabel, body) {
  return `${normalizeText(dateLabel)}\u0000${normalizeText(body)}`
}

function keyHash(key) {
  return crypto.createHash("sha256").update(key).digest("hex")
}

function loadIgnoredHashes() {
  if (!fs.existsSync(IGNORE_FILE)) return new Set()
  try {
    const data = JSON.parse(fs.readFileSync(IGNORE_FILE, "utf8"))
    return new Set(Array.isArray(data) ? data : [])
  } catch {
    return new Set()
  }
}

function parseSourceEntries(markdown) {
  const lines = markdown.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n")
  const rawEntries = []
  let current = null

  for (const line of lines) {
    const m = line.match(/^\[([^\]]+)\]\s*(.*)$/)
    if (m) {
      if (current) rawEntries.push(current)
      current = { tag: m[1].trim(), lines: [m[2].replace(/\s+$/, "")] }
    } else if (current) {
      current.lines.push(line.replace(/\s+$/, ""))
    }
  }
  if (current) rawEntries.push(current)

  return rawEntries
    .map((raw) => {
      const isPrivate = /(^|\s)私密(?=\s|$)/.test(raw.tag)
      const dateLabel =
        raw.tag.replace(/(^|\s)私密(?=\s|$)/g, " ").replace(/\s+/g, " ").trim() || "未标注日期"
      const rawBody = raw.lines.join("\n").replace(/^\n+|\n+$/g, "")
      const bodyMd = rawBody
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
        .join("\n\n")
      return { dateLabel, isPrivate, bodyMd, key: entryKey(dateLabel, rawBody) }
    })
    .filter((entry) => entry.bodyMd)
}

function splitFrontMatter(markdown) {
  const normalized = markdown.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n/)
  if (!match) return { frontMatter: "", body: normalized }
  return { frontMatter: match[0], body: normalized.slice(match[0].length) }
}

function parseNoteEntries(body, headingRe) {
  const matches = [...body.matchAll(headingRe)]
  const entries = []
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i]
    const dateLabel = match[1].trim()
    const start = match.index + match[0].length
    const end = i + 1 < matches.length ? matches[i + 1].index : body.length
    const content = body.slice(start, end).trim()
    entries.push({ dateLabel, body: content, key: entryKey(dateLabel, content) })
  }
  return entries
}

function formatShanghaiIso(date = new Date()) {
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000)
  return `${shifted.toISOString().slice(0, 19)}+08:00`
}

function renderPublicBlock(entry) {
  return `## ${entry.dateLabel}\n\n${entry.bodyMd}`
}

function renderPrivateBlock(entry) {
  return `### ${entry.dateLabel}\n\n${entry.bodyMd}`
}

function findContinuation(existingEntries, entry) {
  const next = normalizeText(entry.bodyMd)
  const matches = existingEntries
    .filter((old) => {
      if (old.dateLabel !== entry.dateLabel) return false
      const prev = normalizeText(old.body)
      return prev.length > 0 && next.length > prev.length && next.startsWith(prev)
    })
    .sort((a, b) => normalizeText(b.body).length - normalizeText(a.body).length)
  return matches[0] || null
}

function prependPublicEntries(newEntries, updatedEntries) {
  const markdown = fs.readFileSync(PUBLIC_NOTE, "utf8")
  const { frontMatter, body } = splitFrontMatter(markdown)
  const existingEntries = parseNoteEntries(body, /^##\s+(.+)$/gm)
  const updateMap = new Map(updatedEntries.map((item) => [item.oldKey, item.entry]))
  const existingBlocks = existingEntries.map((old) => {
    const updated = updateMap.get(old.key)
    return `## ${old.dateLabel}\n\n${updated ? updated.bodyMd : old.body}`
  })
  if (existingBlocks.length === 0 && body.trim()) existingBlocks.push(body.trim())
  const blocks = [...newEntries].reverse().map(renderPublicBlock)
  const nextBody = [...blocks, ...existingBlocks].filter(Boolean).join("\n\n") + "\n"
  let nextFrontMatter = frontMatter
  if (/^lastmod:.*$/m.test(nextFrontMatter)) {
    nextFrontMatter = nextFrontMatter.replace(/^lastmod:.*$/m, `lastmod: ${formatShanghaiIso()}`)
  } else {
    nextFrontMatter = nextFrontMatter.replace(/\n---\n$/, `\nlastmod: ${formatShanghaiIso()}\n---\n`)
  }
  fs.writeFileSync(PUBLIC_NOTE, `${nextFrontMatter}\n${nextBody}`, "utf8")
}

function prependPrivateEntries(newEntries, updatedEntries) {
  let existingBody = ""
  if (fs.existsSync(PRIVATE_NOTE)) {
    const existing = fs
      .readFileSync(PRIVATE_NOTE, "utf8")
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n")
    const header = existing.match(/^##\s+随想\s*$/m)
    existingBody = (header ? existing.slice(header.index + header[0].length) : `\n${existing}`).trim()
  }
  const existingEntries = parseNoteEntries(existingBody, /^###\s+(.+)$/gm)
  const updateMap = new Map(updatedEntries.map((item) => [item.oldKey, item.entry]))
  const existingBlocks = existingEntries.map((old) => {
    const updated = updateMap.get(old.key)
    return renderPrivateBlock({
      dateLabel: old.dateLabel,
      bodyMd: updated ? updated.bodyMd : old.body,
    })
  })
  if (existingBlocks.length === 0 && existingBody) existingBlocks.push(existingBody)
  const blocks = [...newEntries].reverse().map(renderPrivateBlock)
  const nextBody = [...blocks, ...existingBlocks].filter(Boolean).join("\n\n")
  fs.mkdirSync(path.dirname(PRIVATE_NOTE), { recursive: true })
  fs.writeFileSync(PRIVATE_NOTE, `## 随想\n\n${nextBody}\n`, "utf8")
}

function git(args, options = {}) {
  return execFileSync("git", args, { cwd: ROOT, stdio: "inherit", ...options })
}

function changedTargetPaths() {
  const candidates = ["content/blog/thoughts.md", "static/secret/vault.json"]
  return candidates.filter((candidate) => {
    const status = execFileSync("git", ["status", "--porcelain", "--", candidate], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim()
    return Boolean(status)
  })
}

function pushChanges(paths, latestLabel) {
  if (paths.length === 0) return
  execFileSync(process.execPath, [VERIFY_SCRIPT], { cwd: ROOT, stdio: "inherit" })
  git(["commit", "-m", `feat: sync thoughts (${latestLabel})`, "--", ...paths])
  try {
    git(["push", "origin", "main"])
  } catch {
    console.warn("[sync] push 被拒绝，尝试 rebase 到 origin/main 后重试…")
    git(["pull", "--rebase", "--autostash", "origin", "main"])
    execFileSync(process.execPath, [VERIFY_SCRIPT], { cwd: ROOT, stdio: "inherit" })
    git(["push", "origin", "main"])
  }
}

function main() {
  const { source, push, debounce, quiet } = parseArgs(process.argv.slice(2))
  if (!fs.existsSync(source)) {
    throw new Error(`找不到随想源文件: ${source}`)
  }

  const allSourceEntries = parseSourceEntries(fs.readFileSync(source, "utf8"))
  const ignoredHashes = loadIgnoredHashes()
  const sourceEntries = allSourceEntries.filter((entry) => !ignoredHashes.has(keyHash(entry.key)))
  const publicMarkdown = fs.readFileSync(PUBLIC_NOTE, "utf8")
  const publicEntries = parseNoteEntries(splitFrontMatter(publicMarkdown).body, /^##\s+(.+)$/gm)
  const publicKeys = new Set(publicEntries.map((entry) => entry.key))

  let privateEntries = []
  if (fs.existsSync(PRIVATE_NOTE)) {
    const privateMarkdown = fs
      .readFileSync(PRIVATE_NOTE, "utf8")
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n")
    privateEntries = parseNoteEntries(privateMarkdown, /^###\s+(.+)$/gm)
  }
  const privateKeys = new Set(privateEntries.map((entry) => entry.key))

  const newPublic = []
  const updatedPublic = []
  for (const entry of sourceEntries.filter((item) => !item.isPrivate)) {
    if (publicKeys.has(entry.key)) continue
    const old = findContinuation(publicEntries, entry)
    if (old && !updatedPublic.some((item) => item.oldKey === old.key)) {
      updatedPublic.push({ oldKey: old.key, entry })
    } else if (!old) {
      newPublic.push(entry)
    }
  }

  const newPrivate = []
  const updatedPrivate = []
  for (const entry of sourceEntries.filter((item) => item.isPrivate)) {
    if (privateKeys.has(entry.key)) continue
    const old = findContinuation(privateEntries, entry)
    if (old && !updatedPrivate.some((item) => item.oldKey === old.key)) {
      updatedPrivate.push({ oldKey: old.key, entry })
    } else if (!old) {
      newPrivate.push(entry)
    }
  }

  const hasPublicChanges = newPublic.length > 0 || updatedPublic.length > 0
  const hasPrivateChanges = newPrivate.length > 0 || updatedPrivate.length > 0
  const labelEntries = sourceEntries.length ? sourceEntries : allSourceEntries
  const latestLabel = labelEntries.length
    ? labelEntries[labelEntries.length - 1].dateLabel
    : new Date().toISOString().slice(0, 10)

  if (hasPublicChanges || hasPrivateChanges) {
    if (debounce > 0 && Date.now() - fs.statSync(source).mtimeMs < debounce * 1000) {
      if (!quiet) {
        console.log(`[sync] 随想源文件刚更新，等待 ${debounce} 秒稳定后再同步。`)
      }
      return
    }

    if (hasPublicChanges) prependPublicEntries(newPublic, updatedPublic)
    if (hasPrivateChanges) {
      prependPrivateEntries(newPrivate, updatedPrivate)
      execFileSync(process.execPath, [SEAL_SCRIPT], { cwd: ROOT, stdio: "inherit" })
    }

    console.log(
      `[sync] 公开随想：新增 ${newPublic.length} 条、续写更新 ${updatedPublic.length} 条；` +
        `私密随想：新增 ${newPrivate.length} 条、续写更新 ${updatedPrivate.length} 条（倒序，最新在前）。`
    )
  } else if (!quiet) {
    console.log("[sync] 没有新增随想。")
  }

  if (push) {
    const paths = changedTargetPaths()
    if (paths.length === 0) {
      if (!hasPublicChanges && !hasPrivateChanges && !quiet) {
        console.log("[sync] 工作区没有待推送的随想更新。")
      }
      return
    }
    pushChanges(paths, latestLabel)
  }
}

try {
  main()
} catch (err) {
  console.error(`[ERROR] ${err?.message || err}`)
  process.exit(1)
}
