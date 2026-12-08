# dsh-publish-pipeline · 发布流水线

一期内容，两个出口：**公众号长文 HTML** + **小红书 7 张 3:4 卡片**。改内容不改版式，每期 15–25 分钟。

这是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件（bundle）。装好之后，**左侧栏会出现一个「发布流水线」图标**：点开是选期、出稿、预览公众号和卡片的操作面板；同时也随包分发一个 skill，对 agent 说一句「出一期」就能跑完整条流水线。

## 为什么做这个

同一个选题要发两个平台，通常是排版两遍、尺寸对两遍、占位符漏一个就发出去。这套流水线把版式固定成 CSS，把内容收敛成两个文件：

- `issue.md` —— 公众号正文（Markdown + frontmatter）
- `xhs.json` —— 小红书 7 张卡（只填文字，不写样式）

版式和尺寸写死在 `templates/`，**你只改内容**。

## 安装

**方式一：装本地目录（推荐）**

1. 克隆本仓库
2. 打开 DSH → **插件** → **添加插件** → 选择克隆下来的目录
3. 重启 DSH

**方式二：命令行**

```bash
git clone https://github.com/Gin3601/Publish-ipeline.git
dsh plugin --profile desktop add ./Publish-ipeline
```

装完在 DSH 技能目录里会出现 `publish-pipeline`，左侧栏多一个「发布流水线」图标。

> 左侧栏图标由 `client.js` 注册（`sidebar.panellist` + `main`），面板页面由 `index.js` 挂在 `/publish-pipeline/`。
> 只装 CLI、不装插件时没有图标——那是预期行为。
>
> **`exports` 必须保留 `"./package.json": "./package.json"`。** DSH 的客户端扫描用
> `createRequire(profileBase).resolve('<包名>/package.json')` 找包清单；`exports` 里缺这一行时
> Node 抛 `ERR_PACKAGE_PATH_NOT_EXPORTED`，宿主把异常吞掉后判定「不是客户端包」——
> 结果是左侧栏图标静默消失、`__DSH_BOOT__` 里没有这个条目、日志里一个字都没有。
> 改 `exports` 时别删它。

## 左侧栏面板

点左侧栏的「发布流水线」：

- 左边列出 `content/` 下的每一期（带「公众号 ✓ / 卡片 7」状态）
- **出稿 + 体检**：按顺序跑 `build.mjs` → `render.mjs` → `check.mjs`，日志直接显示在下面
- **新建一期**：等价于 `node new.mjs <slug>`
- 下面一排 tab：**公众号预览**（`out/<slug>/wechat.html`）、**卡片**（平铺 `out/<slug>/xhs/*.png`）、**逐段编辑**
- **主题 / 字体**：一行两个下拉。主题来自 `templates/themes/`，字体来自 `templates/fonts/`（含行楷、隶书、琥珀等艺术字，只作用标题）
- **逐段编辑**：一整页纸的富文本编辑器，工具栏只有排版动作，写字区所见即所得——
  - 选中文字点 B / I / U / S / 高亮，写回的就是 `issue.md` 的行内标记
  - 段落下拉切换正文 / 小节 / 列表 / 提示 / 大字
  - 每段右上角悬停出现上移、下移、删除
  - 标尺标出纸张的左右页边距（56px）
  - **保存并重排**：写回 `issue.md` 后自动跑 `build.mjs --target=wechat`

面板和 agent 跑的是同一套脚本，所以两边结果一致。想改面板本身只改 `lib/panel.html`，刷新页面即可；改 `lib/routes.js`（新增接口）才需要重载插件。

## 用法

五条命令，在该目录执行：

```bash
node doctor.mjs                      # 0. 环境体检（node / Chrome / 目录）
node new.mjs 2026-12-01-openai       # 1. 建一期
#   改 content/2026-12-01-openai/issue.md 和 xhs.json
node build.mjs 2026-12-01-openai     # 2. 出公众号 HTML
node render.mjs 2026-12-01-openai    # 3. 出小红书 7 张 PNG
node check.mjs 2026-12-01-openai     # 4. 体检，全绿再发
```

产物在 `out/<slug>/`：

| 文件 | 用途 |
|---|---|
| `wechat.html` | 浏览器打开 → 全选复制 → 粘进公众号编辑器 |
| `xhs.html` | 卡片预览页 |
| `xhs/*.png` | 7 张 1080×1440，直接传小红书 |

或者直接对 agent 说「按 `<slug>` 出一期」，它会自己跑完 4 步并汇报体检结果。

## 从任意来源取料（可选）

第 1 步不一定要自己写。`news.mjs` 把外部来源归一成同一种素材条目，再生成一期骨架——**不绑定任何插件**。

```bash
node news.mjs sources                                   # 看有哪些来源
node news.mjs pick  --days=2 --min=7 --limit=12          # 看候选（默认读 RSS 新闻精选的库）
node news.mjs pack  2026-12-04-minimax-m4 --tag=MoE      # 建一期
```

| `--from` | 来源 |
|---|---|
| 省略 | dsh-rss-news-daily 的 `store.db`（唯一自带 LLM 分数和标签的来源） |
| `rss:<url>` | RSS / Atom，远程直接抓 |
| `json:<path>` | JSON 数组或 `{items:[]}`，字段名不同用 `--map` 映射 |
| `md:<path>` | Markdown 的链接清单（`- [标题](url)` 或 `1. [标题](url)`），或 `##` 小节 |
| `csv:<path>` | CSV / TSV，表头用 `--map` 对 |

```bash
# 自己的脚本导出的 JSON
node news.mjs pack 2026-12-04-x --from=json:./export.json \
  --map=title:name,url:link,date:publishedAt,score:weight

# 别人发来的 Excel 导出的表
node news.mjs pack 2026-12-04-y --from=csv:./rows.csv \
  --map=title:标题,url:链接,date:日期,score:评分

# 任意博客的 RSS
node news.mjs pack 2026-12-04-z --from=rss:https://example.com/feed.xml --days=30

# 上次生成的日报 markdown（会自动读出 来源 · 日期 · 评分 · #标签）
node news.mjs pack 2026-12-04-w --from=md:./digests/2026-11-27-rss-briefing.md --days=30
```

`pack` 会多做一份 `content/<slug>/news-material.md`：入选条的 标题 / 来源 / 日期 / 分数 / 标签 / 链接 / 摘要，外加**交叉标签统计**（同一标签被 ≥2 条命中 = 可能是本期主线）。`issue.md` 的标题栏目、`xhs.json` 封面的条数/来源数/时间窗也会填成真实值。

**它不给成稿。** 素材是别人写的标题和摘要，直接抄会变成排比句堆砌。正文要自己重写（顺着交叉标签找到主线，给一个判断），卡片里的 `待写` 要自己换掉。

要接一个没有适配器的来源，把它归一成 `{ title, url, source, date, score, reason, tags[], summary }` 即可：在 `lib/sources/` 加个文件导出 `{ id, label, load }`，在 `index.mjs` 的 `REGISTRY` 登记一行。只做打分（自己跑模型或人工标）不必写适配器，导出成 JSON 走 `--from=json` 就行。

## 目录

```
.
├── new.mjs / build.mjs / render.mjs / check.mjs / doctor.mjs
├── news.mjs      任意来源 → 一期的取料桥（可选）
├── lib/          wechat.mjs（Markdown→HTML） xhs.mjs（JSON→卡片） png.mjs theme.mjs figs.mjs
│   └── sources/  来源适配器：sqlite / rss / json / markdown / csv + util.mjs
├── templates/    wechat.css（公众号版式） xhs.css（卡片版式） themes/*.json（9 套配色）
├── content/      _template/（新一期从这里复制）
├── out/          产物（已 gitignore）
├── skills/       publish-pipeline/SKILL.md（agent 读的说明书）
└── docs/         DETAIL.md（插件详情页）
```

## 内容格式

完整字段在 [skills/publish-pipeline/SKILL.md](skills/publish-pipeline/SKILL.md) 和 `content/_template/` 里。要点：

- 小节写成 `## 01 标题`，编号自动变橙色小字
- 插图放 `content/<slug>/figs/*.svg`，正文用 `{{FIG 文件名 | 图注}}` 引用
- `:::note 一句话` 变成左侧竖线提示块
- 公众号：`<h2>` ≥ 3 个、插图 ≥ 1 张，否则体检不过
- 卡片：7 张固定版式，安全区已写死在 CSS 里；间距走 8px 网格，正文/标题/大数字共用一条 80px 左基线
- 插图：画布宽 700、安全区 16；`lib/figs.mjs` 的 helper 负责居中、截断和防越界

## 体检会拦什么

- 公众号：未替换占位符、缺 H1、插图 < 1、小节 < 3、外链图片、插图文字或图元出画布
- 卡片：尺寸不是 1080×1440、内容出安全区、最大连续空白 > 216px、左基线跑偏、非封面卡首块起点不齐

## 已知边界

1. **公众号插图是内联 SVG，粘进编辑器会掉。** 需按 `figs/` 顺序手动上传 4 张 PNG。
2. **卡片渲染依赖本机 Chrome**（`CHROME` 环境变量可覆盖路径）。
3. **卡片字体只用本机字体**，不引 Google Fonts（国内拉不到，等不到字体整版会飘）；字体栈在 `templates/xhs.css` 的 `--sans` / `--mono`。
4. **不含抖音。** 9:16 口播稿另做，文字可复用 `xhs.json`。
5. **换风格只改 CSS 变量**，别在内容文件里覆盖样式。

## 许可

MIT。见 [LICENSE](LICENSE)。
