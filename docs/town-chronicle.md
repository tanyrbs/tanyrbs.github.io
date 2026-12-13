# 小镇编年史

`/map/` 页现在分成两半：上半仍是原来那张宽幅交互地图（`home-map-card.html`），下半是「小镇编年史」。

## /map/ 的页面结构

```
layouts/_default/map.html
└─ .map-page-showcase（grid，gap 16px，max-width 1220）
   ├─ home-map-card.html     大图保持不变
   └─ town-chronicle.html    横线分割 + 编年史
```

- **横线分割**：`.chronicle-divider`，虚线 + 金色 ◆，接在两张图之间。
- **城市 · THE TOWN**：白天 / 夜间两张 16:9 地图**并排**（不再是切换，而是一起看），下面是城市介绍与「空地上的下一步」。
- **夜间地图的月亮**：沿用首页同一套光斑（`top: 6.6%`、`left: 60.8%`、宽 8%，`chronicle-moon-glint` 4.2s 呼吸）。首页用的是 `.home-map-frame::after`，编年史用 `.chronicle-moon`，两处几何参数要一起改；路灯的光是画在图里的，不用 CSS 补。
- **人物 · RESIDENTS**：开场白引用块 + 角色卡网格。赤红只写蚊香蝌蚪（不写妙蛙种子）。
- **隐藏人物**：第 6 张卡是 `<details>`，默认折叠，展开只有「无」。它是栅格里的一格，所以会和其它角色卡对齐成 3×2。

文案全部在 `data/town.yaml` 的 `chronicle` 下（`city` / `people.cast` / `people.hidden`）。系列数、文章数、空地数由模板自动统计，不用写死。

## 相关文件

| 文件 | 作用 |
| --- | --- |
| `layouts/partials/town-chronicle.html` | 编年史模板（读 `data/town.yaml`） |
| `assets/css/town-chronicle.css` | 编年史样式，只在 `layout: map` 的页面加载 |
| `data/town.yaml` | `chronicle` 文案 + 原有 `planned` / `sprites` |
| `layouts/_default/map.html` | 引入编年史 partial |

换图仍然只替换 `static/img/town/town-map-day.jpg`、`town-map-night.jpg`（16:9、昼夜同构图），月亮坐标跟着首页一起改。

## 验收要点

1. `npm run verify` 通过（`hugo --minify --gc` 无警告）。
2. `/map/`：大图不变；下方虚线分割；两张地图并排；夜间月亮呼吸；角色卡 5 张 + 折叠的「隐藏人物」；展开显示「无」。
3. 窄屏（≤860px）两张地图改成上下排列；角色卡自动折行；移动端不出横向滚动。
