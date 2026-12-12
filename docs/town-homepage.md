# 首页小镇：怎么长出一座街

首页不是固定插画，而是由内容生成的一条街。**一个系列 = 一座房子**，系列越多，街道越宽，横向滚动查看。

## 文件分工

| 文件 | 作用 |
| --- | --- |
| `layouts/index.html` | 首页：街道、对话框、系列索引、最新投递、作者卡 |
| `layouts/partials/series-town.html` | 把文章按 `lectureSeries` 聚合成系列，并计算顺序、篇数、最新一篇、系列链接 |
| `layouts/partials/town-scene.html` | 整条街的 SVG：天空、地面、房子、计划地块、路灯、小人、猫狗 |
| `layouts/partials/town-house.html` | 单座房子。四套外形轮换使用，招牌和门牌绑定真实系列数据 |
| `layouts/partials/town-planned.html` | 虚线“计划中”地块 |
| `data/town.yaml` | 招牌短名、计划中的系列（想加就加） |
| `assets/css/town.css` | 白天/夜间配色、街道、对话框、索引卡片 |
| `assets/js/town.js` | 白天/夜间切换、房子对话框、左右翻页、键盘方向键 |
| `assets/js/site.js` | 文章页字数、公式数、阅读进度、目录高亮 |

文章页的系列进度条、上一篇/下一篇也在 `layouts/_default/single.html` 和 `assets/css/pixel.css` 里。

## 新增一个系列

1. 在新文章 front matter 写一个新的 `lectureSeries`，例如：
   ```yaml
   lectureSeries: "推理引擎"
   lectureNumber: 1
   ```
2. 如果想让它排在指定位置，把名字加进 `hugo.toml` 的 `seriesOrder`。
3. 如果招牌上要短名，把名字加进 `data/town.yaml` 的 `shortNames`；没写就自动截取前 5 个字。
4. 房子外形会按 1–4 循环复用；招牌颜色、门牌号、对话框内容都来自真实系列数据，不会重复。

系列超过 4 个之后，街道会变宽；桌面端出现左右箭头，手机端横向拖动，键盘可以用方向键在房子之间移动。

## 加“计划中”的地块

编辑 `data/town.yaml`：

```yaml
planned:
  - name: 分布式训练
    note: 想从数据并行讲到 FSDP。
```

每加一条，街尾就多一块虚线房子，同时首页索引里多一张虚线卡片。

## 白天 / 夜间

- 默认白天；右上角太阳按钮可切到夜间。
- 选择存在 `localStorage` 的 `converging-town-theme`，刷新和翻页后保留。
- 只切换首页小镇和页头/页脚；文章页保持暖纸阅读模式，避免长文反色。
- 配色都在 `assets/css/town.css` 顶部的 `body.is-home` 和 `html[data-town-theme="night"] body.is-home` 两个变量块里。

## 以后换成 Banana 3 生成的房子

最省事的做法是“生成的房子贴图 + 现在的 SVG 街道”：

1. 把带洋红背景的 sprite sheet 存成 `static/img/town/sprites.png`。
2. 我会用脚本切出四张透明 PNG（道场、工坊、图书馆、咖啡馆）和 trainer / dog。
3. 在 `data/town.yaml` 加一个 `sprites` 映射：
   ```yaml
   sprites:
     强化学习: dojo.png
     verl 框架解析: workshop.png
     LLM基础架构: library.png
     随想: cafe.png
   ```
4. `town-house.html` 里优先用贴图，没有贴图就回退到现在的 SVG 房子。

这样新系列仍然可以自动加房子；想换新外形时，生成一张新的洋红底 shopfront 即可。

## 两个注意点

- **不要把“四栋房子”的整张插画直接当首页**。它会锁死系列数量，也不方便响应式和键盘访问。整张插画更适合做 `/town/` 总览页或文章页头图。
- **不要在生成图里写字**。模型生成的中文/数字通常不可用；招牌和门牌都由 Hugo 实时渲染。
