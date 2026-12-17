# Converging

<https://tanyrbs.github.io/> — THT 的个人博客。采用**复古暖纸像素编辑风**统一全站视觉：顶栏全局常驻、左侧紧凑导航与个人名片栏、首页以「专题系列」作为展示入口（地图只在 `/map/` 页）；内容支持手写 Markdown 短文与 LuaLaTeX 编译笔记，并在页面上统一排版呈现。

## 页面结构

| 页面 | 内容与布局 |
|---|---|
| 全局顶栏 | 所有页面顶部常驻：小镇图标 + `CONVERGING`、全站白天/夜间主题切换（默认跟随系统）、「地图」按钮、建造标语与 `2025.01 — 至今` |
| 首页 `/` | 两栏布局（保留左侧栏、无右侧栏）：首屏 4 列「专题系列」卡片；下方为「近期更新」与「写作计划」 |
| 小镇大图 `/map/` | 独立宽幅交互式小镇地图（由顶栏「地图」按钮进入，全站唯一出现地图的位置），无右侧栏，带 `← 返回首页` |
| 文章 `/articles/` | 按 `lectureSeries` 分系列框展示全部文章；左侧栏附带可跳转「文章系列」框，右侧栏仅显示「最新发布 / 标签」（自动去重） |
| 文章页 | 标题横幅 + 衬线正文 + 系列进度条与上下篇导航；左侧栏切换为「目录 / 关于」标签页（带阅读进度条），右侧栏保留「最新发布 / 分类 / 标签」 |
| 文章索引 `/archives/` | 按年份归档（多于 1 个年份时自动显示年份跳转条） |
| 分类 `/categories/` | 按系列汇总的卡片列表 |
| 标签 `/tags/` | 标签索引 |
| 搜索 `/search/?q=关键词` | Pagefind 全文检索，左侧栏搜索框直接提交到这里 |
| 关于 `/about/` | 个人信息与联系方式（Email / GitHub / X） |
| 秘密房间 `/secret/` | 隐藏私密页（不入导航、RSS、sitemap 与站内搜索）；仅持有密钥者可在浏览器内存中解密，进入后面对「日记」与「目标」两扇门，地图左上角小神社埋有无标识入口 |

`/blog/` 和 `/notes/` 是两条内容来源各自的列表页，导航里不露出但链接可访问。

窄屏（≤960px）自动切到单栏：顶部展示移动工具栏（`☰ + 站点名 + 搜索`），左侧栏收进抽屉。

## 目录结构

```text
archetypes/            hugo new 用的文章骨架（blog.md）
assets/css/            main.css（基础骨架）、lecture.css（文章排版）、latex-note.css（LaTeX 正文）、pixel.css（全站复古像素视觉层）、site-theme.css（昼夜主题调色板，由 head.html 内联进文档）
assets/js/             site.js（抽屉/目录/进度/字数统计）、town.js（全站昼夜主题与地图图层同步）、secret.js（Web Crypto AES-256-GCM 内存解密）
content/
  blog/                Markdown 短文（每篇一个 .md）
  notes/               LaTeX 笔记构建产物目录（由脚本生成，不要手改）
  articles.md          合并文章列表页
  archives.md          按年份归档页
  map.md               独立宽幅小镇地图页（/map/）
  secret.md            隐藏加密日记页（/secret/，禁用 sitemap/RSS/搜索）
  search.md            全文搜索页
  about.md             关于页
data/town.yaml         小镇短名与首页「写作计划」条目（planned）
latex/<slug>/          LaTeX 笔记源文件：main.tex + preamble.tex + figures/
layouts/
  _default/            baseof、single、list、articles、archives、terms、search、map、secret、rss、404
  partials/            head、home-topbar、nav、profile、profile-body、sidebar-tabs、sidebar-town、home-map-card、right-rail、series-town、series-palette…
  shortcodes/          lecture-box（四种彩色盒子）
scripts/
  hugo.mjs             跨平台调用 Hugo
  verify.mjs           L1 本地校验门禁（脚本语法、LaTeX %! 头、目录边界、Hugo 构建、可选 Pagefind）
  latex/               compile.mjs（TeX → HTML）、postprocess.mjs（清洗 + KaTeX + frontmatter）、new-note.mjs
  secret/seal.mjs      本地秘密房间加密脚本（PBKDF2-SHA256 600k + AES-256-GCM，封存日记与目标两扇门）
  sync-thoughts.mjs    随想同步脚本（公开条目写入 content/blog/thoughts.md，私密条目写入 secret-src/suixiang.md 并重封）
secret-src/            本地秘密明文（diary.md、goals.md、suixiang.md）与密钥 key.txt（仅本地存在，已在 .gitignore 与 verify.mjs 中双重禁止提交）
static/
  img/town/            同构图白天/夜间小镇地图（town-map-day.jpg / town-map-night.jpg）
  secret/vault.json    加密后的秘密房间密文（仅含随机盐、IV 与密文，无任何明文）
docs/                  设计与技术调研文档（不参与构建）
```

## 常用命令

```bash
npm ci                                              # 首次安装构建依赖（KaTeX 等）

node scripts/hugo.mjs new content/blog/my-post.md   # 按骨架新建 Markdown 文章
npm run note:new -- <slug> --title "标题"            # 新建 LaTeX 笔记骨架
npm run serve                                       # 本地预览 http://localhost:1313

npm run notes                                       # 编译 latex/ 下的笔记 + KaTeX 转 MathML
npm run site                                        # hugo --minify --gc
npm run search                                      # pagefind 建搜索索引
npm run verify                                      # 本地校验门禁（语法 + %! 头 + 目录边界 + Hugo 构建）
npm run verify:full                                 # 完整校验（含 Pagefind 搜索索引）
npm run publish                                     # notes + site + search 一键构建
npm run secret:seal                                 # 本地加密 diary.md + goals.md + suixiang.md → static/secret/vault.json
npm run thoughts:sync -- --push                     # 同步 Obsidian 随想新增条目（公开/私密分流）并校验、提交、推送
```

Windows 上 Hugo 不在 PATH 时，`scripts/hugo.mjs` 会自动查找 `../tools/hugo/hugo.exe`；也可通过环境变量 `HUGO` 指定路径。

## 站点设置（`hugo.toml`）

| 键 | 作用 |
|---|---|
| `title` | 站点名（侧栏顶部、顶栏、浏览器标签页、RSS） |
| `params.author` | 作者名（关于卡片） |
| `params.tagline` | 侧栏品牌块标语 |
| `params.homeIntro` | 站点简介 |
| `params.affiliation` / `affiliationSecondary` | 关于卡片两行学校/机构 |
| `params.email` / `github` / `x` / `wechat` | 关于卡片的四个图标链接（邮箱 / GitHub / X / 微信） |
| `params.avatar` | 侧栏关于卡片头像（600×600 方图，位于 `static/img/`） |
| `params.seriesOrder` | 首页与 `/articles/` 中系列的展示顺序，未列出的排在后面 |
| `params.seriesColors` | 各系列主题色（`color` / `soft` / `border`） |

## 内容模型

| | Markdown 短文 | LaTeX 笔记 |
|---|---|---|
| 源文件 | `content/blog/<slug>.md` | `latex/<slug>/main.tex` |
| 依赖 | 只要 Hugo | 还要 TeX Live（make4ht） |
| 公式 | `$...$` / `$$...$$`，构建期转 MathML | 原生 LaTeX，构建期转 MathML |
| 适合 | 随笔、教程、少量公式 | 公式密集、要出 PDF、已在 Overleaf 里写 |

页面零 JS 渲染公式：两种来源构建产物均为 KaTeX MathML，不加载 MathJax/KaTeX 运行时。

### 分组：系列、分类、标签

`/articles/` 与首页「专题系列」按 `lectureSeries` 聚合：

```yaml
lectureSeries: "强化学习"     # 系列名，就是分组键
lectureNumber: 2              # 系列内排序
categories: ["强化学习"]       # 分类页与文章页右侧栏「分类」
tags: ["PPO", "GAE"]          # 右侧栏「标签」
```

LaTeX 笔记元数据写在 `main.tex` 顶部的 `%!` 注释中：

```latex
%! title: 梯度、策略梯度与 PPO
%! date: 2026-10-25
%! slug: rl-ppo
%! series: 强化学习
%! number: 1
%! tags: 强化学习, PPO, 策略梯度
%! description: 一句话摘要，用于列表与搜索。
```

新增系列时直接填入新的 `lectureSeries`，推送后会自动生成系列卡片、`/categories/<系列>/` 与 `/tags/<标签>/`，无需额外注册。

## 写一篇 Markdown 短文

```bash
node scripts/hugo.mjs new content/blog/rope.md
```

正文可用的四种彩色盒子（`layouts/shortcodes/lecture-box.html`）：

```markdown
{{</* lecture-box kind="summary" title="本文摘要" */>}}摘要{{</* /lecture-box */>}}
{{</* lecture-box kind="definition" title="定义 · RoPE" */>}}定义{{</* /lecture-box */>}}
{{</* lecture-box kind="analysis" title="分析" */>}}推导{{</* /lecture-box */>}}
{{</* lecture-box kind="remark" title="备注" */>}}备注{{</* /lecture-box */>}}
```

完成后将 `draft` 设为 `false`，运行 `npm run verify` 确认无误后推送即可。

## 发布一篇 LaTeX 笔记

### 三步走（无需本地装 TeX）

```bash
# 1) 生成骨架：latex/<slug>/{main.tex,preamble.tex,figures/}
npm run note:new -- rl-dpo --title "DPO 推导" --series "强化学习" --number 3 \
     --tags "强化学习,DPO" --description "一句话摘要"

# 2) 将 Overleaf 正文贴入 main.tex（保留顶部 %! 元数据）

# 3) 推送，CI 在 texlive 容器内编译并部署（约 2–4 分钟）
git add latex/rl-dpo && git commit -m "add note: rl-dpo" && git push
```

构建管线：

```text
latex/<slug>/main.tex
   │ make4ht -l -f html5 … "mathjax"      （中文必须 LuaLaTeX）
   ▼ latex-out/<slug>/body.raw.html
   │ scripts/latex/postprocess.mjs
   │   · 修 tex4ht + ctex 的畸形标签
   │   · KaTeX 把 \(…\) / \[…\] 渲染成 MathML
   │   · 生成目录、front matter、git 最后更新时间
   ▼ content/notes/<slug>/index.md + assets/notes/<slug>/body.html
   │ hugo
   ▼ public/ → pagefind → GitHub Pages
```

## 秘密房间（本地加密日记与目标）

`/secret/` 是一个纯前端解密的私密房间，不出现在导航、RSS、`sitemap.xml` 与站内搜索结果中；地图左上角小神社埋有**无标签隐藏入口**。解锁后会出现「日记」与「目标」两扇门，分别展示两份独立内容。

- **加密方式**：`PBKDF2-SHA256`（600,000 次迭代 + 16 字节随机盐）+ `AES-256-GCM`（12 字节随机 IV），本地图片会自动 Base64 内联进密文。
- **零明文泄露**：明文仅存于本地 `secret-src/diary.md`、`secret-src/goals.md`、`secret-src/suixiang.md`，密钥仅存于本地 `secret-src/key.txt`（这些文件均由 `.gitignore` 和 `scripts/verify.mjs` 双重禁止提交），仓库与网页只含纯密文 `static/secret/vault.json`。浏览器仅在内存中解密，不写入 `localStorage` / Cookie，刷新或点击「重新上锁」即清空。
- **随想分流**：本地 Obsidian `随想.md` 中无 `私密` 标签的新条目会按倒序（最新在前）写入公开笔记 `content/blog/thoughts.md`；带 `[私密]` 标签的新条目只写入本地 `secret-src/suixiang.md`，并附加到 `/secret/`「日记」门的随想分区，绝不进入公开内容。

更新内容流程：

```bash
# 1) 首次运行会自动生成本地模板 secret-src/diary.md 与 secret-src/goals.md
npm run secret:seal

# 2) 分别编辑 secret-src/diary.md（日记）与 secret-src/goals.md（目标）
#    私密图片可放 secret-src/images/ 并用相对路径引用

# 3) 将强密钥写入本地 secret-src/key.txt（已被 .gitignore 忽略，绝不提交），
#    seal 会自动读取；未提供 key.txt 时退回隐藏输入（屏幕显示 *）
npm run secret:seal

# 4) 只提交并推送密文
git add static/secret/vault.json && git commit -m "update secret room" && git push
```

> `secret-src/key.txt` 是解密 `/secret/` 的唯一密钥，请自行在密码管理器或离线处备份；密钥丢失将无法解密已发布的 `vault.json`。

更新随想流程：

```bash
# 1) 在 Obsidian 的 D:\01_kownledge\Obsidian\00_收件箱\随想.md 末尾继续追加条目
#    每条以 [日期] 开头；需要私密发布的在方括号内加「私密」，如 [2026.12.11 私密]

# 2) 同步新增条目（只追加新增内容，不重复已有条目；公开与私密均倒序最新在前）
npm run thoughts:sync -- --push

# 或只更新本地内容与密文，不自动提交推送
npm run thoughts:sync
```

> 未写完的草稿可用源文件条目哈希暂缓同步：将哈希加入本地 `secret-src/thoughts-ignore.json`（JSON 字符串数组）；该条内容一旦继续改写，哈希变化后会恢复同步。

## 部署

`.github/workflows/pages.yml` 包含两个 job：

1. `notes`：在 `texlive/texlive` 容器里把每个 `.tex` 编译为 HTML 片段；
2. `build`：`npm ci` → KaTeX 渲染 → Hugo 构建 → Pagefind 建索引 → 部署到 GitHub Pages。

## 已知坑

- **tex4ht 版本差异会改变公式包裹标签**：`postprocess.mjs` 兼容本地与 CI 容器的不同标签形式，并在转换后自检——产物残留 `mathjax-*` 或原始 `\(` / `\[` 时直接报错阻断发布。
- **中文必须走 LuaLaTeX**：`make4ht -x`（XeLaTeX）和 pdfLaTeX 会静默丢弃中文正文，`compile.mjs` 会统计汉字数量防漏。
- **不要手改生成目录**：`latex-out/`、`assets/notes/`、`static/notes/`、`content/notes/*/`、`public/`、`resources/_gen/` 均由脚本自动重建。

## 依赖

- Hugo Extended 0.162+
- Node 20+（`scripts/*.mjs`，KaTeX 走 npm）
- TeX Live（含 `make4ht`/tex4ht），仅本地编译 LaTeX 笔记时需要——可只交给 CI 编译

## 文档

- [docs/town-homepage.md](docs/town-homepage.md) — 全局顶栏、首页分栏与同构图昼夜小镇地图说明
- [docs/latex-native-publishing.md](docs/latex-native-publishing.md) — make4ht 与 lwarp / LaTeXML / Pandoc 的实测对比
- [docs/quartz-inspired-roadmap.md](docs/quartz-inspired-roadmap.md) — Quartz 可迁移思路分析
- [AGENTS.md](AGENTS.md) — 仓库不变量与本地校验门禁说明
