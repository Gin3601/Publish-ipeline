# dsh-publish-pipeline · 发布流水线

一期内容，两个出口：**公众号长文 HTML** + **小红书 7 张 3:4 卡片**。改内容不改版式，每期 15–25 分钟。

这是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件（bundle），随包分发一个 skill。装好之后，对 agent 说一句「出一期」就能跑完整条流水线。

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

装完在 DSH 技能目录里会出现 `publish-pipeline`。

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

## 目录

```
.
├── new.mjs / build.mjs / render.mjs / check.mjs / doctor.mjs
├── lib/          wechat.mjs（Markdown→HTML） xhs.mjs（JSON→卡片） png.mjs theme.mjs figs.mjs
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
- 卡片：7 张固定版式，安全区已写死在 CSS 里

## 体检会拦什么

- 公众号：未替换占位符、缺 H1、插图 < 1、小节 < 3、外链图片
- 卡片：尺寸不是 1080×1440、内容出安全区、最大连续空白 > 216px

## 已知边界

1. **公众号插图是内联 SVG，粘进编辑器会掉。** 需按 `figs/` 顺序手动上传 4 张 PNG。
2. **卡片渲染依赖本机 Chrome**（`CHROME` 环境变量可覆盖路径）。
3. **不含抖音。** 9:16 口播稿另做，文字可复用 `xhs.json`。
4. **换风格只改 CSS 变量**，别在内容文件里覆盖样式。

## 许可

MIT。见 [LICENSE](LICENSE)。
