/**
 * 适配器 · Markdown
 *
 * 两种写法都吃：
 *   1. 链接清单 —— `- [标题](url)` 或 `1. [标题](url)`；紧随的缩进行 / `>` 引用行
 *      会解析出 来源 · 日期 · 评分 · #标签 · 摘要
 *   2. 小节 —— `## 标题` + 下面第一段当摘要（没有外链也行）
 *
 * 纯锚点链接（`[科技](#科技)`）会被跳过：那是目录，不是条目。
 * 同一个文件先按清单解析，够 2 条就不再退化成小节模式。
 */

import { readFileSync } from 'node:fs'

export const id = 'markdown'
export const label = 'Markdown 文件'
export const hint = 'md:./notes.md（链接清单 -/1. 或 ## 小节）'

// 无序 - * + 与有序 1. 1) 都算
const BULLET = /^\s{0,3}(?:[-*+]|\d+[.)])\s+(?:\*\*)?\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/
const HEADING = /^\s{0,3}(#{1,4})\s+(.+?)\s*$/

/** 从缩进/引用注释里抠出 来源 / 日期 / 评分 / 标签 / 摘要 */
function readMeta(text) {
  const flat = text.replace(/[*_`>]/g, ' ').replace(/\s+/g, ' ').trim()
  const segs = flat.split('·').map(s => s.trim()).filter(Boolean)

  const date = (flat.match(/\b(\d{4}-\d{2}-\d{2})\b/) || [])[1] || ''
  const score = parseFloat((flat.match(/评分\s*(\d+(?:\.\d+)?)/) || [])[1] || '') || 0
  const tags = [...flat.matchAll(/#([^\s#·|—–]+)/g)].map(x => x[1])

  // 「摘要：…」到下一个「背景|影响|译：」之间
  const summary = (flat.match(/摘要[：:]\s*(.+?)(?=\s(?:背景|影响|译)[：:]|$)/) || [])[1] || ''

  // 第一段通常是来源名（不含数字评分、不含 #标签）
  const first = segs[0] || ''
  const source = first && !/评分|^\d{4}-/.test(first) && !first.startsWith('#') ? first : ''

  return {
    source,
    date,
    score,
    tags,
    reason: summary ? summary.slice(0, 80) : '',
    summary: summary || flat.slice(0, 300),
  }
}

export function parseMarkdown(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/)

  /* ---- 1. 链接清单 ---- */
  const bullets = []
  for (let i = 0; i < lines.length; i++) {
    const m = BULLET.exec(lines[i])
    if (!m) continue
    const [, title, url] = m
    if (/^#/.test(url)) continue // 目录锚点

    // 紧随的缩进行 / > 引用行 = 元数据；空行跳过，遇到新条目即停
    const trail = []
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j]
      if (!l.trim()) { if (trail.length) break; else continue }
      if (BULLET.test(l) || HEADING.test(l)) break
      if (!/^\s{2,}|^\s*>/.test(l)) break // 顶格正文不算这条的元数据
      trail.push(l.trim())
      if (trail.join(' ').length > 1200) break
    }

    const meta = readMeta(
      // 优先只认 `>` 引用行：纯缩进行常是译者补的中文副题，拿它当来源会错
      (trail.some(l => l.startsWith('>')) ? trail.filter(l => l.startsWith('>')) : trail).join('\n')
    )
    // 缩进里的第一行中文常是译者补的标题/副题，倒也不用
    bullets.push({
      title,
      url,
      source: meta.source,
      date: meta.date,
      score: meta.score,
      reason: meta.reason,
      tags: meta.tags,
      summary: meta.summary,
    })
  }
  if (bullets.length >= 2) return bullets

  /* ---- 2. 小节模式 ---- */
  const sections = []
  let cur = null
  for (const line of lines) {
    const h = HEADING.exec(line)
    if (h) {
      if (cur) sections.push(cur)
      cur = { level: h[1].length, title: h[2].replace(/[*_`]/g, ''), body: [] }
      continue
    }
    if (cur) cur.body.push(line)
  }
  if (cur) sections.push(cur)

  return sections
    // 只用 2–3 级标题当条目；H1 是文档标题，不算条目
    .filter(s => s.level >= 2 && s.level <= 3)
    .map(s => {
      const body = s.body.join('\n').trim()
      const link = /\bhttps?:\/\/\S+/.exec(body)
      return {
        title: s.title,
        url: link ? link[0] : '',
        source: '',
        date: '',
        score: 0,
        reason: '',
        tags: [],
        summary: body.split(/\n{2,}/)[0],
      }
    })
}

export async function load(target) {
  if (!target) throw new Error('需要 Markdown 文件路径')
  const path = target.replace(/^file:\/\//, '')
  const items = parseMarkdown(readFileSync(path, 'utf8'))
  if (!items.length) throw new Error('没解析出条目（既没有 `- [标题](url)` 清单，也没有 ## 小节）')
  return items
}
