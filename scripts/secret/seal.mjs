#!/usr/bin/env node
// Local zero-dependency encryption tool for the secret room.
// Reads plaintext Markdown rooms from secret-src/diary.md and secret-src/goals.md
// (gitignored), plus optional secret-src/suixiang.md appended to the diary room as
// a 随想 section; converts to HTML (inlining local images inside the encrypted
// payload), encrypts with PBKDF2-SHA256 (600,000 iters) + AES-256-GCM,
// verifies round-trip decryption, and writes ONLY ciphertext to static/secret/vault.json.
//
// Passphrase source order: SECRET_PASSPHRASE env var, local key file
// secret-src/key.txt (gitignored), or hidden interactive prompt.
//
// Usage:
//   npm run secret:seal
//   node scripts/secret/seal.mjs [--input secret-src/diary.md] [--goals secret-src/goals.md]
//                                  [--thoughts secret-src/suixiang.md]
//                                  [--output static/secret/vault.json] [--key-file secret-src/key.txt]

import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import readline from "node:readline"
import { fileURLToPath } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, "..", "..")
const ITERATIONS = 600_000
const KEY_LEN = 32
const SALT_LEN = 16
const IV_LEN = 12

function parseArgs(argv) {
  let input = path.join(ROOT, "secret-src", "diary.md")
  let goalsInput = path.join(ROOT, "secret-src", "goals.md")
  let thoughtsInput = path.join(ROOT, "secret-src", "suixiang.md")
  let output = path.join(ROOT, "static", "secret", "vault.json")
  let keyFile = path.join(ROOT, "secret-src", "key.txt")
  let keyFileExplicit = false
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--input" && argv[i + 1]) input = path.resolve(ROOT, argv[++i])
    else if (argv[i] === "--goals" && argv[i + 1]) goalsInput = path.resolve(ROOT, argv[++i])
    else if (argv[i] === "--thoughts" && argv[i + 1]) thoughtsInput = path.resolve(ROOT, argv[++i])
    else if (argv[i] === "--output" && argv[i + 1]) output = path.resolve(ROOT, argv[++i])
    else if (argv[i] === "--key-file" && argv[i + 1]) {
      keyFile = path.resolve(ROOT, argv[++i])
      keyFileExplicit = true
    }
  }
  return { input, goalsInput, thoughtsInput, output, keyFile, keyFileExplicit }
}

const STARTER_DIARY = `# 日记

## 2026.12.12

这是第一篇只在本地明文保存、加密后才会推送到博客的日记。

- 支持标题、列表、引用、加粗、斜体、代码块和分割线
- 支持本地图片：放到 \`secret-src/images/\` 后写 \`![描述](images/photo.jpg)\`，加密时会自动内联进密文里，不会暴露在仓库中
- 每次写完后在终端运行 \`npm run secret:seal\`，再 \`git add static/secret/vault.json && git commit && git push\` 即可更新
`

const STARTER_GOALS = `# 目标

在这里记录想完成的目标与计划。

- 写下具体、可检查的目标
- 定期回顾进度
`

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function guessMime(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  switch (ext) {
    case ".png": return "image/png"
    case ".jpg":
    case ".jpeg": return "image/jpeg"
    case ".webp": return "image/webp"
    case ".gif": return "image/gif"
    case ".svg": return "image/svg+xml"
    default: return "application/octet-stream"
  }
}

function resolveImageSrc(rawSrc, baseDir) {
  const src = rawSrc.trim()
  if (/^(https?:|data:)/i.test(src)) return src
  const abs = path.resolve(baseDir, src)
  if (!fs.existsSync(abs)) {
    throw new Error(`找不到本地图片: ${src}（期望路径: ${abs}）`)
  }
  const mime = guessMime(abs)
  const b64 = fs.readFileSync(abs).toString("base64")
  return `data:${mime};base64,${b64}`
}

function renderInline(text, baseDir) {
  const tokens = []
  const stash = (html) => {
    const idx = tokens.length
    tokens.push(html)
    return `\u0000T${idx}\u0000`
  }

  let s = text
  // Inline code
  s = s.replace(/`([^`]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`))
  // Images
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
    const resolved = resolveImageSrc(src, baseDir)
    return stash(`<img src="${escapeHtml(resolved)}" alt="${escapeHtml(alt)}" loading="lazy">`)
  })
  // Links
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    const cleanHref = href.trim()
    const safe = /^(https?:|mailto:|\/|#)/i.test(cleanHref) ? cleanHref : "#"
    const extAttrs = /^https?:/i.test(safe) ? ' target="_blank" rel="noopener noreferrer"' : ""
    return stash(`<a href="${escapeHtml(safe)}"${extAttrs}>${escapeHtml(label)}</a>`)
  })

  s = escapeHtml(s)
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>")
  s = s.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "<em>$1</em>")

  return s.replace(/\u0000T(\d+)\u0000/g, (_, i) => tokens[Number(i)])
}

function renderMarkdown(md, baseDir, defaultTitle = "秘密房间") {
  const lines = md.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").split("\n")
  const out = []
  let title = defaultTitle
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Fenced code block
    const fence = line.match(/^```(\w*)\s*$/)
    if (fence) {
      const codeLines = []
      i++
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i])
        i++
      }
      i++ // skip closing fence
      out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`)
      continue
    }

    // Blank line
    if (!line.trim()) {
      i++
      continue
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      out.push("<hr>")
      i++
      continue
    }

    // Headings
    const h = line.match(/^(#{1,4})\s+(.+)$/)
    if (h) {
      const level = h[1].length
      const text = h[2].trim()
      if (level === 1 && title === defaultTitle) {
        title = text
      } else {
        const tag = `h${Math.max(2, Math.min(4, level))}`
        out.push(`<${tag}>${renderInline(text, baseDir)}</${tag}>`)
      }
      i++
      continue
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const qLines = []
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        qLines.push(lines[i].replace(/^>\s?/, ""))
        i++
      }
      const inner = qLines.map((l) => (l.trim() ? `<p>${renderInline(l, baseDir)}</p>` : "")).join("")
      out.push(`<blockquote>${inner}</blockquote>`)
      continue
    }

    // Unordered list
    if (/^[-*+]\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^[-*+]\s+/, ""), baseDir)}</li>`)
        i++
      }
      out.push(`<ul>${items.join("")}</ul>`)
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\d+\.\s+/, ""), baseDir)}</li>`)
        i++
      }
      out.push(`<ol>${items.join("")}</ol>`)
      continue
    }

    // Paragraph (join consecutive plain lines)
    const pLines = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(```|#{1,4}\s|>\s?|[-*+]\s+|\d+\.\s+|(-{3,}|\*{3,}|_{3,})\s*$)/.test(lines[i])
    ) {
      pLines.push(lines[i].trim())
      i++
    }
    out.push(`<p>${pLines.map((l) => renderInline(l, baseDir)).join("<br>")}</p>`)
  }

  return { title, html: out.join("\n") }
}

function promptHidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("非交互终端下请通过 secret-src/key.txt 或环境变量 SECRET_PASSPHRASE 提供密钥。"))
      return
    }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    const origWrite = rl._writeToOutput
    rl._writeToOutput = function (str) {
      if (str.startsWith(question)) origWrite.call(this, str)
      else if (str === "\r\n" || str === "\n" || str === "\r") origWrite.call(this, "\n")
      else origWrite.call(this, "*")
    }
    rl.question(question, (answer) => {
      rl.close()
      resolve(answer)
    })
  })
}

async function getPassphrase(keyFile, keyFileExplicit) {
  if (process.env.SECRET_PASSPHRASE) {
    console.log("已从环境变量 SECRET_PASSPHRASE 读取密钥。")
    return process.env.SECRET_PASSPHRASE
  }
  if (fs.existsSync(keyFile)) {
    const pass = fs.readFileSync(keyFile, "utf8").replace(/^\uFEFF/, "").trim()
    if (pass.length < 6) {
      throw new Error(`密钥文件 ${path.relative(ROOT, keyFile)} 中的密钥过短（至少 6 位，建议 12 位以上随机组合），已取消。`)
    }
    console.log(`已从本地密钥文件读取密钥: ${path.relative(ROOT, keyFile)}`)
    return pass
  }
  if (keyFileExplicit) {
    throw new Error(`找不到密钥文件: ${path.relative(ROOT, keyFile)}`)
  }
  const p1 = await promptHidden("请输入加密密钥（建议 12 位以上强密码）: ")
  if (!p1 || p1.length < 6) {
    throw new Error("密钥过短（至少 6 位，建议 12 位以上随机组合），已取消。")
  }
  const p2 = await promptHidden("请再次输入密钥确认: ")
  if (p1 !== p2) {
    throw new Error("两次输入的密钥不一致，已取消。")
  }
  return p1
}

function sealPayload(payloadObj, passphrase) {
  const salt = crypto.randomBytes(SALT_LEN)
  const iv = crypto.randomBytes(IV_LEN)
  const key = crypto.pbkdf2Sync(passphrase, salt, ITERATIONS, KEY_LEN, "sha256")

  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
  const plainBuf = Buffer.from(JSON.stringify(payloadObj), "utf8")
  const encrypted = Buffer.concat([cipher.update(plainBuf), cipher.final()])
  const tag = cipher.getAuthTag()
  // Web Crypto API AES-GCM expects ciphertext || authTag (16 bytes)
  const ctWithTag = Buffer.concat([encrypted, tag])

  return {
    v: 1,
    kdf: "PBKDF2-SHA256",
    iterations: ITERATIONS,
    salt: salt.toString("base64"),
    iv: iv.toString("base64"),
    ct: ctWithTag.toString("base64"),
  }
}

function verifyRoundtrip(vault, passphrase, expectedRooms) {
  const salt = Buffer.from(vault.salt, "base64")
  const iv = Buffer.from(vault.iv, "base64")
  const ctWithTag = Buffer.from(vault.ct, "base64")
  const ct = ctWithTag.subarray(0, ctWithTag.length - 16)
  const tag = ctWithTag.subarray(ctWithTag.length - 16)

  const key = crypto.pbkdf2Sync(passphrase, salt, vault.iterations, KEY_LEN, "sha256")
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv)
  decipher.setAuthTag(tag)
  const plain = Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8")
  const parsed = JSON.parse(plain)
  if (!parsed || !parsed.rooms) {
    throw new Error("自检解密校验失败。")
  }
  for (const [id, expected] of Object.entries(expectedRooms)) {
    const room = parsed.rooms[id]
    if (!room || room.title !== expected.title || typeof room.html !== "string") {
      throw new Error("自检解密校验失败。")
    }
  }
}

function formatLocalTimestamp(date) {
  const pad = (n) => String(n).padStart(2, "0")
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function main() {
  const { input, goalsInput, thoughtsInput, output, keyFile, keyFileExplicit } = parseArgs(process.argv.slice(2))

  const roomDefs = [
    { id: "diary", label: "日记", input, template: STARTER_DIARY },
    { id: "goals", label: "目标", input: goalsInput, template: STARTER_GOALS },
  ]

  const created = []
  for (const def of roomDefs) {
    if (!fs.existsSync(def.input)) {
      fs.mkdirSync(path.dirname(def.input), { recursive: true })
      fs.writeFileSync(def.input, def.template, "utf8")
      created.push(def)
    }
  }

  if (created.length > 0) {
    console.log("已为你创建本地明文模板（已加入 .gitignore，绝不会上传 GitHub）：")
    for (const def of created) {
      console.log(`  ${path.relative(ROOT, def.input)}`)
    }
    console.log("编辑完日记/目标后，再次运行 npm run secret:seal 即可加密封存。")
    return
  }

  const rooms = {}
  for (const def of roomDefs) {
    const md = fs.readFileSync(def.input, "utf8")
    const { title, html } = renderMarkdown(md, path.dirname(def.input), def.label)
    let roomHtml = html
    let updatedAtDate = fs.statSync(def.input).mtime

    if (def.id === "diary" && fs.existsSync(thoughtsInput)) {
      const thoughtsMd = fs.readFileSync(thoughtsInput, "utf8")
      const rendered = renderMarkdown(thoughtsMd, path.dirname(thoughtsInput), "随想")
      if (rendered.html.trim()) {
        roomHtml = `${roomHtml}\n${rendered.html}`
      }
      const thoughtsMtime = fs.statSync(thoughtsInput).mtime
      if (thoughtsMtime > updatedAtDate) updatedAtDate = thoughtsMtime
    }

    rooms[def.id] = {
      title,
      updatedAt: formatLocalTimestamp(updatedAtDate),
      html: roomHtml,
    }
  }

  const passphrase = await getPassphrase(keyFile, keyFileExplicit)

  const payload = { rooms }

  console.log("正在使用 PBKDF2-SHA256 (600,000 次) + AES-256-GCM 加密...")
  const vault = sealPayload(payload, passphrase)
  verifyRoundtrip(vault, passphrase, rooms)

  fs.mkdirSync(path.dirname(output), { recursive: true })
  fs.writeFileSync(output, JSON.stringify(vault, null, 2) + "\n", "utf8")

  const kb = (Buffer.byteLength(JSON.stringify(vault)) / 1024).toFixed(1)
  const sealedLabels = roomDefs.map((def) => def.label).join("、")
  console.log(`[OK] 加密自检通过（${sealedLabels}），密文已写入 ${path.relative(ROOT, output)}（${kb} KB）。`)
  console.log("提示：只提交 static/secret/vault.json，secret-src/（明文与 key.txt）已由 .gitignore 与 verify 门禁双重隔离。")
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message || err}`)
  process.exit(1)
})
