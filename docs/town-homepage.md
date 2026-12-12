# 首页小镇：白天/夜间俯视地图

首页是一张 **16:9 的俯视小镇地图**。白天和夜间是两张独立地图，但四个系列的语义位置一致：

| 系列 | 位置 |
| --- | --- |
| 强化学习 | 左边房子 |
| verl 框架解析 | 右边房子 |
| LLM基础架构 | 研究所 |
| 随想 | 池塘 |
| 计划中的系列 | 菜地 |
| THT | 中央的主角 + 皮卡丘 |

## 文件分工

| 文件 | 作用 |
| --- | --- |
| `layouts/index.html` | 首页：左栏标题/图例、地图、热点、对话框、系列索引、最新投递、作者卡 |
| `layouts/partials/series-town.html` | 把文章按 `lectureSeries` 聚合成系列，并计算篇数、最新一篇、系列链接 |
| `data/town.yaml` | 招牌短名、计划中的系列 |
| `assets/css/town.css` | 地图布局、热点、对话框、白天/夜间、索引卡片 |
| `assets/js/town.js` | 白天/夜间切换、热点对话框、移动端底部弹层、键盘方向键 |
| `static/img/town/town-map-day.jpg` | 白天地图（2000x1125，无 UI） |
| `static/img/town/town-map-night.jpg` | 夜间地图（2000x1125，无 UI） |
| `static/img/town/lab-observatory.png` | 额外的研究所/天文台建筑贴图，留给以后的新系列 |

## 地图热点

四个系列的热点坐标写在 `layouts/index.html` 的 `$spotsDay` / `$spotsNight` 里。热点用 CSS 变量切换：

```html
style="--dl:...;--dt:...;--dw:...;--dh:...;--nl:...;--nt:...;--nw:...;--nh:..."
```

白天用 `--dl/--dt/...`，夜间用 `--nl/--nt/...`。菜地和主角也各有一套昼夜坐标。

热点包括：四个系列、菜地（计划中的系列）、主角（关于）。

## 地图标签

- 房子上方的小牌子：系列名 + 篇数，坐标在 `$labelsDay` / `$labelsNight`。
- 木牌：白天有 `CONVERGING` 和 `LLM LAB`，夜里有 `CONVERGING` 和 `计划中`。
- 主角上方有 `THT` 小牌子。
- 这些标签全部 `pointer-events: none`，不会挡住热点点击。

## 白天 / 夜间

- 默认白天；右上角 `☀ 白天 / ☾ 夜间` 切换，选择存在 `localStorage`。
- 两张图叠在同一位置，用 CSS `opacity` 切换，不闪。
- 两张图都是 2000x1125、16:9、无物品栏/时间栏/体力条。
- 文章页保持暖纸阅读模式。

## 移动端

- 地图在手机上是 `680px` 宽的横向可拖动区域，保留建筑细节。
- 点建筑出现底部弹层；拖动地图查看右侧。
- 左栏图例在手机上隐藏，下面的系列索引仍然完整。

## 新增系列

1. 新文章写一个新的 `lectureSeries`；
2. 把名字加进 `hugo.toml` 的 `seriesOrder`（决定顺序）；
3. 在 `data/town.yaml` 的 `shortNames` 加短名（可选）；
4. 地图只画前四个系列；第五个及以后先出现在下面的系列索引里。
5. 如果新系列需要自己的房子，生成一张新的俯视地图，替换 `town-map-day.jpg` / `town-map-night.jpg`，再更新 `$spotsDay` / `$spotsNight`。

## 头像

- 头像读取 `static/img/avatar-hero.png`，原图直接使用，不重绘、不裁切。
- 旧头像 `static/img/avatar.JPG` 只作为加载失败时的回退。

## 旧版街道

`town-scene.html`、`town-house.html`、`town-sprite.html` 和 `dojo.png` 等侧视街道文件仍保留在仓库里，但首页已经不再使用，后续可以删掉。
