# 小镇地图与全站壳层说明

全站统一使用**复古暖纸像素编辑风**（`assets/css/pixel.css`）：所有页面共享顶部精简横条与左侧紧凑侧边栏，首页不再使用独立双壳层。

## 布局与页面职责

- **全局顶栏（`layouts/partials/home-topbar.html`）**：所有页面顶部常驻（约 44px 高、无边框阴影），从左到右依次为：
  1. 小镇像素屋图标 + `CONVERGING`
  2. `☀ 白天 / ☾ 夜间` **全站主题**切换按钮：默认跟随系统 `prefers-color-scheme`，点击后手动选择写入 `localStorage` 的 `converging-site-theme` 并优先于系统（旧键 `converging-map-time` / `converging-town-theme` 兼容读取）。切换同时改变 `<html data-theme>`、页面底色与地图图层
  3. `地图` 按钮（跳转至独立宽幅交互地图页 `/map/`）
  4. 左对齐标语：`一个用文章慢慢长出来的小镇，正在建设中，未完待续~`
  5. 最右侧建造时间铭牌：`2025.01 — 至今`
- **首页 `/`（`layouts/index.html`）**：两栏布局（左侧栏 `224px` + 主展示区，无右侧栏）：
  1. **首屏左右分栏（`.home-top-split`）**：左侧为 4 排纵向「专题系列」卡片（与地图上下齐平），右侧为 16:9 交互式昼夜小镇地图（`.home-map-card`，整张地图可点击进入 `/map/`，建筑热点与系列标签优先）。
  2. **近期更新**：最新 5 篇文章的紧凑索引行。
  3. **写作计划（`#home-roadmap`）**：读取 `data/town.yaml` 的 `planned`，空时自动隐藏。
- **独立地图页 `/map/`（`content/map.md` + `layouts/_default/map.html`）**：无右侧栏，宽幅展示完整交互式地图，标题栏带 `← 返回首页`。
- **侧栏系列 / 分类自动去重**：
  - 首页 `/`：主区域已展示「专题系列」→ 左侧栏不显示「文章系列」，无右侧栏。
  - 非文章列表页（`/articles/`、`/archives/`、`/categories/`、`/tags/`、`/search/`、`/about/`、`/map/`）：左侧栏在导航与关于之间展示可点击的「文章系列」框（`sidebar-town.html`）→ 右侧栏自动隐藏「分类」面板（仅保留「最新发布 / 标签」）。
  - 具体文章与笔记页（`/blog/*`、`/notes/*`）：左侧栏切换为「目录 / 关于」标签页 → 右侧栏自动保留「分类」面板。
  - 秘密房间 `/secret/`：无右侧栏、左侧栏不显示「文章系列」。

## 昼夜主题的加载方式

主题调色板在 `assets/css/site-theme.css`，但**不以外链形式加载**：`layouts/partials/head.html` 用 `resources.Get … | minify` 把它内联进 `<head>`（排在 `pixel.css` 之后，层叠顺序不变）。这样浏览器即使拿到的是一份旧 HTML、或部署窗口期某个指纹化 CSS 文件 404，夜间配色也不会单独丢失，不会出现「按钮显示夜间、页面还是暖纸白」的半主题状态。

同一条"不要只靠 CSS 兜底"的约定：首页的精简地图卡片**在模板里就不输出** `.home-map-bar`，只有 `/map/` 的宽幅卡片才有那条 `CONVERGING TOWN` 标题栏（不再用 `.home-map-card-compact .home-map-bar { display: none }` 去隐藏）。

## 昼夜同构图与建筑热点

白天（`static/img/town/town-map-day.jpg`）与夜间（`static/img/town/town-map-night.jpg`）采用**100% 构图重合的 16:9 像素俯视图**，图中已手绘清晰的 `Converging Town` 与 `LLM Lab` 木质告示牌，两图切换时所有建筑、道路、湖泊与标签坐标零偏移。

| 区域 | 对应目标 | 悬浮标签 | 坐标（`$spots` / 热点） |
| --- | --- | --- | --- |
| 左上红顶木屋 | 强化学习 | 显示（系列名 + 篇数） | `l:22% t:18% w:20% h:33%` |
| 右上绿顶工坊 | verl 框架解析 | 显示（系列名 + 篇数） | `l:60% t:16% w:22% h:31%` |
| 右下石砌天文台 | LLM 基础架构 | 显示（系列名 + 篇数） | `l:66% t:48% w:27% h:32%` |
| 底部湖泊木栈桥 | 随想 | 显示（系列名 + 篇数） | `l:37% t:72% w:26% h:28%` |
| 左下篱笆菜地 | 写作计划（`#home-roadmap`） | 无标签（悬停显示浅蓝虚线框） | `l:11% t:60% w:26% h:27%` |
| 左上角小神社 | 秘密房间（`/secret/`） | **完全隐身**（无标签、无悬停虚线框） | `l:13.5% t:6% w:9.5% h:18%` |

### 点击优先级

地图表面本身也是一块通往 `/map/` 宽幅地图的入口，右下角 `查看大图 ↗` 按钮是它的可见标识。叠放顺序保证小目标优先：

| 层 | 元素 | 点击结果 |
| --- | --- | --- |
| `z-index: 5` | 系列悬浮标签（`随想`、`强化学习` 等） | 该系列分类页 |
| `z-index: 4` | 建筑热区（含 `写作计划`、`角落神社`） | 各自目标 |
| `z-index: 1` | `.map-expand` 整图入口 | `/map/` 大图 |

鼠标停在建筑或标签上时跳系列，停在空地或右下角按钮上时进大图——只有空地会点亮整图入口的金色内框，建筑仍用奶油色虚线框。`/map/` 页自身不再套这层入口（`isFullMap` 为真时不输出 `.map-expand`）。

## 文件分工

| 文件 | 作用 |
| --- | --- |
| `layouts/_default/baseof.html` | 全站统一壳层（顶栏 + 移动栏 + 左侧栏 + 主区 + 条件右侧栏 + 页脚） |
| `layouts/partials/home-topbar.html` | 全局精简顶栏（图标、昼夜按钮、地图入口、标语、建造时间） |
| `layouts/partials/home-map-card.html` | 首页与 `/map/` 共用的交互地图卡片、共享昼夜热点与浮动标签 |
| `layouts/partials/sidebar-town.html` | 非首页/非文章页左侧栏的「文章系列」可跳转卡片 |
| `layouts/partials/series-town.html` | 按 `lectureSeries` 聚合文章，计算篇数、最新一篇、配色与分类链接 |
| `layouts/index.html` | 首页（左 4 排专题 + 右地图分栏、近期更新、写作计划） |
| `layouts/_default/map.html` | 独立宽幅地图页 `/map/` |
| `data/town.yaml` | 系列短名与「写作计划」列表（`planned`） |
| `assets/css/pixel.css` | 全站复古像素编辑风样式、顶栏、侧栏、首页分栏与地图样式 |
| `assets/css/site-theme.css` | 昼夜主题调色板、地图融边覆盖；由 `head.html` 内联进 `<head>`，不单独请求 |
| `assets/js/town.js` | 全局昼夜状态同步（`[data-map-toggle]` ↔ `[data-map-surface]`）与键盘/触屏热点交互 |
| `static/img/town/town-map-day.jpg` | 同构图白天地图（16:9） |
| `static/img/town/town-map-night.jpg` | 同构图夜间地图（16:9） |

## 换图与新增系列

1. **新增文章系列**：在文章 front matter 填新的 `lectureSeries`，在 `hugo.toml` 的 `seriesOrder` / `seriesColors` 中配置顺序与配色；第 5 个及以后的系列会自动出现在专题列表与分类页中。
2. **更新小镇地图**：替换 `static/img/town/town-map-day.jpg` 与 `static/img/town/town-map-night.jpg`（保持 16:9 且昼夜构图一致），如建筑位置变化，只需在 `layouts/partials/home-map-card.html` 中同步更新 `$spots` 与 `$labels`。
3. **历史遗留文件**：早期版本的 `assets/css/town.css` 与 `layouts/partials/town-*.html` 已不再被 `head.html` / `baseof.html` 引用，留作参考，后续可按需清理。
