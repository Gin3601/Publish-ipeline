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

## 产物

`out/<slug>/`：

- `wechat.html` —— 浏览器打开 → 全选复制 → 粘进公众号编辑器
- `xhs.html` —— 卡片预览页
- `xhs/*.png` —— 7 张 1080×1440

## 体检（check.mjs）会拦什么

- 公众号：未替换的占位符、缺 H1、插图 < 1、小节 < 3、外链图片
- 卡片：尺寸不是 1080×1440、内容出安全区、最大连续空白 > 216px

全绿才算完成。不要跳过这一步，也不要改了内容不重新跑。

## 边界（必须告诉用户）

1. **公众号里的插图是内联 SVG，粘进编辑器会掉。** 需要按 `content/<slug>/figs/` 顺序手动上传 4 张图。
2. **卡片渲染依赖本机 Chrome。** 没有 Chrome 就 `render.mjs` 失败。
3. **不做抖音。** 9:16 口播稿要另做（可复用 `xhs.json` 的文字）。
4. **换风格只改 CSS 变量**，`templates/wechat.css` 和 `templates/xhs.css` 的 `:root`，不要在内容文件里覆盖样式。
