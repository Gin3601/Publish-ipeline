---
name: publish-pipeline
description: 用发布流水线做一期内容：一个选题 → 公众号长文 HTML + 小红书 7 张 3:4 卡片 PNG，附体检。当用户说「出一期」「做这期的公众号和小红书」「日更」「按上次的版式再来一篇」时使用。不适用于只写一段文案、或只做单张海报。
---

# 发布流水线

一期内容，两个出口。改内容不改版式，每期 15–25 分钟。

## 环境

包根目录就是流水线根目录（本 SKILL.md 在 `skills/publish-pipeline/`，向上两级）。
所有命令在该根目录执行，需要本机 Chrome（可用 `CHROME` 环境变量指定路径）。

## 什么时候用

- 用户要把一个选题做成「公众号长文 + 小红书图文」一套
- 用户说「出一期」「日更」「按上次版式再来一篇」
- 用户给了一个仓库/文章/素材，要变成可发布的推文

不适用：只写文案（直接写）、只做单张海报（用卡片 skill）。

## 五步

```bash
node doctor.mjs                      # 0. 体检环境：node / chrome / 目录
node new.mjs <slug>                  # 1. 建一期（从 content/_template 复制）
node build.mjs <slug>                # 2. 出公众号 HTML
node render.mjs <slug>               # 3. 出小红书 7 张 PNG
node check.mjs <slug>                # 4. 体检，全绿再发
```

`<slug>` 用 `YYYY-MM-DD-短名`，例如 `2026-12-01-openai-skills`。

## 素材从哪来

第 1 步有两种开场：

**A. 素材在手上**（仓库、文章、你自己写的稿）→ `node new.mjs <slug>`，然后直接写 `issue.md`。

**B. 从外部来源取料** → `node news.mjs`，它把任意来源归一成同一种素材条目，再生成一期骨架。`--from` 省略时默认读 dsh-rss-news-daily 的库。

```bash
node news.mjs sources                          # 看有哪些来源可用
node news.mjs pick  --from=… [筛选]             # 先看候选
node news.mjs pack <slug> --from=… [筛选]       # 再建骨架
```

| `--from` | 说明 |
|---|---|
| 省略 | dsh-rss-news-daily 的 `store.db`（唯一带 LLM 分数/标签的来源） |
| `sqlite:<path>` | 指定新闻库 |
| `rss:<url 或 .xml>` | RSS / Atom，远程自动抓取 |
| `json:<path>` | JSON 数组或 `{items:[]}` |
| `md:<path>` | Markdown：`- [标题](url)` / `1. [标题](url)` 清单，或 `## 小节` |
| `csv:<path>` | CSV / TSV |
| 裸 URL / 裸路径 | 猜：URL → rss，按扩展名 → 对应适配器 |

字段名对不上时用 `--map`，左边是流水线要的名字：

```bash
node news.mjs pack <slug> --from=json:./export.json --map=title:name,url:link,date:publishedAt,score:weight,tags:categories
node news.mjs pack <slug> --from=csv:./rows.csv   --map=title:标题,url:链接,date:日期,score:评分,tags:标签
```

Markdown 来源会自动从条目下的 `> 来源 · 日期 · 评分 N · #标签` 里提取元数据；没有这些也能用，只是分数为空。

**筛选参数**（各来源通用）：`--day=YYYY-MM-DD`、`--days=N`（默认 2）、`--min=`（最低分）、`--tag=`（标签包含）、`--limit=`（默认 15）、`--title=`（指定标题）、`--force`（覆盖已存在的期）。

`pack` 建出来的目录比 `new.mjs` 多一份 `news-material.md`：

| 文件 | 内容 |
|---|---|
| `issue.md` | 公众号骨架：标题/栏目/关键词已填，正文是「待写」占位 |
| `news-material.md` | 素材包：每条 标题 / 来源 / 日期 / 分数 / 打分理由 / 标签 / 链接 / 摘要 + 交叉标签 |
| `xhs.json` | 卡片骨架：封面数字（条数、来源数、时间窗）已换成真实值 |

**`pack` 只给骨架，不给成稿。** 素材包里是别人写的标题和摘要，照抄会变成排比句堆砌。必须完成两件事：

1. 读 `news-material.md`，找出交叉标签指向的主线（×N 越多越像主线），自己定一个观点，重写 `issue.md` 的三个小节。
2. 从成稿里抽数字和结论，替换 `xhs.json` 里所有 `待写` / 占位值。

交叉标签（同一条标签被多条命中）是选题信号；只有单条命中的标签多半是噪音。

**接新来源**：归一成 `{ title, url, source, date, score, reason, tags[], summary }` 即可。在 `lib/sources/` 加一个文件，导出 `{ id, label, load(target, opts) }`，再在 `lib/sources/index.mjs` 的 `REGISTRY` 登记一行。纯打分（比如自己跑模型打分）也可以先导出成 JSON 再 `--from=json`，不必写适配器。

## 写什么

一期目录 `content/<slug>/` 有两个输入：

**`issue.md`** —— 公众号正文，带 frontmatter：

```markdown
---
title: 标题（22–25 字）
kicker: 栏目 · 主题
lede: 导语，一句话
meta: [2026.12, 约 6 分钟, 关键词]
ctaLabel: 原始仓库
ctaUrl: https://github.com/...
colophonLeft: 来源 · 2026.12.01
colophonRight: 署名
---
```

- 小节标题写 `## 01 标题`，编号自动变成左侧橙色小字
- 插图放 `content/<slug>/figs/*.svg`，用 `{{FIG 文件名 | 图注}}` 引用（`cover` 是封面）
- `:::note 一句话` 渲染成左侧竖线提示块
- **硬性要求**：`<h2>` ≥ 3 个、插图 ≥ 1 张，否则 `check.mjs` 不过

### 插图（SVG）约定

插图是手写 SVG，`lib/figs.mjs` 提供 helper。规矩和卡片一样，只是尺度不同：

1. **画布宽 700，安全区 16。** 所有内容（文字墨迹、矩形、圆点）落在 `16..684`；要通栏出血就显式传 `x:0, w:700`，别依赖默认值。
2. **文字锚点要对。** `timeline()` 首尾节点用 `start` / `end` 锚贴住内边距，中间用 `middle` 居中在圆点上——旧写法是「统一减 12px」，既没居中，最后一个节点还会被裁掉。
3. **超宽自动截断。** `label()` / `kick()` 传 `maxWidth`，会用 `fit()` 按估算字宽截断加省略号，保证画得下。
4. **基线尽量落在 8 的倍数**，色值只用 `var(--…)`（`check.mjs` 会拦硬编码色值）。

改 helper 时跑一遍 `node check.mjs <slug>`：它会静态解析每张 SVG，把越界的文字和矩形报出来，不需要 Chrome。

**`xhs.json`** —— 7 张卡片，版式固定，只填内容。字段按 `type` 分：

| type | 卡 | 必填 |
|---|---|---|
| `cover` | 封面 | `num` `lines` `matrix` `matrixCap` `lead` `strip` |
| `what` | 结构 | `eye` `big` `rows` `code` `foot` |
| `list` | 清单 | `title` `lead` `cells[]`(`n` `t` `names` `hot`) `body` `note` `strip` |
| `code` | 关键文件 | `title` `code[][]`（`k` 为强调色） `rows` `strip` `foot` |
| `install` | 用法 | `title` `lead` `rows[]`(`lb`+`cmds[]` 或 `tx`) `dirs` `notes[]` |
| `data` | 数据 | `title` `kpis[]` `notes[]` `foot` |
| `source` | 出处 | `label` `url[]` `rows` `notes` `bar` |

字号与安全区写死在 `templates/xhs.css`（正文 26px、标题 96px、数字 168px，左右 80、上下 96）。**不要在 JSON 里写样式。**

改版式只有两条硬规则，别破坏：

1. **垂直节奏走 8px 网格。** 间距只用 `--sp-1`…`--sp-12`（8/16/24/…/96），行高写成整数 px（26/40、32/48、96/104），不要写 `1.55` 这种倍数——倍数算出来的行高不是整数，堆几块就累计漂移。
2. **左基线只有一条，80px。** 正文、标题、大数字的墨迹左缘必须落在同一列；大字号字形自带左边距，用 `--opt-h1` / `--opt-h2` / `--opt-num` 负 margin 补偿，不要用 padding 把整块推走。

所有卡的第一块内容都从 `--sp-8` 起（封面除外），靠字号差拉层次，不靠间距差——这样左右滑卡时标题不会上下跳。

字体只用本机字体，**不引 Google Fonts**（国内拉不到，等不到字体整页都会飘）；字体栈在同一个文件的 `--sans` / `--mono`。

## 产物

`out/<slug>/`：

- `wechat.html` —— 浏览器打开 → 全选复制 → 粘进公众号编辑器
- `xhs.html` —— 卡片预览页
- `xhs/*.png` —— 7 张 1080×1440

## 体检（check.mjs）会拦什么

- 公众号：未替换的占位符、缺 H1、插图 < 1、小节 < 3、外链图片、插图文字/图元出画布
- 卡片：尺寸不是 1080×1440、内容出安全区、最大连续空白 > 216px、**左基线跑偏（墨迹左缘不在 80±4px 内）**、**非封面卡首块内容起点不齐（极差 > 8px）**

后两项是像素级量的，不是目测：`check.mjs` 会把每张卡的墨迹按行切带，比对左缘和首块 y 坐标。

全绿才算完成。不要跳过这一步，也不要改了内容不重新跑。

## 边界（必须告诉用户）

1. **公众号里的插图是内联 SVG，粘进编辑器会掉。** 需要按 `content/<slug>/figs/` 顺序手动上传 4 张图。
2. **卡片渲染依赖本机 Chrome。** 没有 Chrome 就 `render.mjs` 失败。Chrome 需要命名管道，放在沙箱里跑会直接崩（`mojo platform_channel` 拒绝访问），要么放开沙箱，要么在普通终端里跑。
3. **卡片字体依赖本机已装字体**（Noto Sans SC / Segoe UI / Cascadia Mono）。换一台没装 Noto Sans SC 的机器，中文会回落到雅黑，字宽略有差异；`check.mjs` 的左基线检查能把跑偏拦下来。
3. **不做抖音。** 9:16 口播稿要另做（可复用 `xhs.json` 的文字）。
4. **换风格只改 CSS 变量**，`templates/wechat.css` 和 `templates/xhs.css` 的 `:root`，不要在内容文件里覆盖样式。
