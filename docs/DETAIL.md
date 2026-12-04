# 发布流水线

一期内容两个出口：**公众号长文 HTML** + **小红书 7 张 3:4 卡片**。改内容不改版式。

## 它解决什么

写一篇稿子要发两个平台，通常是复制两遍、排版两次、尺寸对两遍。这套流水线把版式固定下来：

- 公众号正文写成 Markdown，套一份 CSS 出**可粘贴的 HTML**
- 小红书 7 张卡写成 JSON，套一份 CSS 出**1080×1440 PNG**
- 发布前统一体检，尺寸、占位符、插图数量不合规直接不过

## 怎么用

左侧栏点「发布流水线」：选一期 → 出稿（build → render → check）→ 预览公众号 / 看卡片。面板与 CLI 跑同一套脚本。

也可以对 agent 说「出一期」，或直接在该目录执行：

```bash
node doctor.mjs            # 环境体检
node new.mjs 2026-12-01-x  # 建一期
node build.mjs 2026-12-01-x
node render.mjs 2026-12-01-x
node check.mjs 2026-12-01-x
```

产物在 `out/<slug>/`：`wechat.html`、`xhs.html`、`xhs/*.png`。

## 内容格式

一期目录 `content/<slug>/` 下两个文件：`issue.md`（公众号正文，带 frontmatter）与 `xhs.json`（7 张卡）。完整字段说明见仓库 README。

## 已知边界

- 公众号插图是内联 SVG，粘进编辑器会丢失，需手动上传 PNG
- 卡片渲染依赖本机 Chrome（`CHROME` 环境变量可覆盖路径）
- 不含抖音：9:16 口播稿要另做
- 换风格只改 `templates/*.css` 的 `:root` 变量

## 许可

MIT。
