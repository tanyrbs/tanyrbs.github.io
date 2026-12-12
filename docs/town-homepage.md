# 首页小镇：俯视图与热点

首页现在是一张 **俯视小镇地图**。四座已建的店铺对应四个系列，三块空地是计划中的系列；文章列表仍然在下面，所以以后加系列不会受地图上的房子数量限制。

## 文件分工

| 文件 | 作用 |
| --- | --- |
| `layouts/index.html` | 首页：地图、地图热点、对话框、系列索引、最新投递、作者卡 |
| `layouts/partials/series-town.html` | 把文章按 `lectureSeries` 聚合成系列，并计算篇数、最新一篇、系列链接 |
| `data/town.yaml` | 招牌短名、计划中的系列 |
| `assets/css/town.css` | 地图布局、热点、对话框、白天/夜间、索引卡片 |
| `assets/js/town.js` | 白天/夜间切换、热点对话框、移动端底部弹层、键盘方向键 |
| `static/img/town/town-map-day.jpg` | 白天地图（夜图调色） |
| `static/img/town/town-map-night.jpg` | 夜间地图原图 |
| `static/img/town/pikachu.png` | 皮卡丘 |
| `static/img/town/charmander.png` | 小火龙 |

## 地图热点

四个系列的热点坐标写在 `layouts/index.html` 的 `$spots` 里：

| 系列 | 位置 |
| --- | --- |
| 强化学习 | 左上道场 |
| verl 框架解析 | 右上工坊 |
| LLM基础架构 | 右下图书馆 |
| 随想 | 左下咖啡馆 |

另外还有公告栏（文章列表）、喷泉（关于）、信箱（RSS）、主角（关于）和三个计划地块的热点。

如果以后换一张新地图，只需要改 `$spots` 和 `$plotSpots` 里的百分比坐标。

## 新增系列

1. 新文章写一个新的 `lectureSeries`；
2. 把名字加进 `hugo.toml` 的 `seriesOrder`（决定顺序）；
3. 在 `data/town.yaml` 的 `shortNames` 加短名（可选）；
4. 地图上多出的系列会出现在下方的系列索引里；地图本身仍然显示前四个已建店铺。

如果新系列值得单独一座房子，重新生成一张带新建筑的俯视地图，替换 `town-map-day.jpg` / `town-map-night.jpg`，再调整热点坐标即可。

## 白天 / 夜间

- 默认白天；右上角 `☀ 白天 / ☾ 夜间` 切换，选择存在 `localStorage`。
- 白天图是夜间原图的暖色调版本；夜间图是原图。
- 两张图叠在同一位置，用 CSS 的 `opacity` 切换，不会闪。
- 文章页保持暖纸阅读模式。

## 头像

- 头像读取 `static/img/avatar-hero.png`，原图直接使用，不重绘、不裁切。
- 旧头像 `static/img/avatar.JPG` 只作为加载失败时的回退。

## 旧版街道

`town-scene.html`、`town-house.html`、`town-sprite.html` 和 `dojo.png` 等侧视街道文件仍保留在仓库里，但首页已经不再使用，后续可以删掉。
