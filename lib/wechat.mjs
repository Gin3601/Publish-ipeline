import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/* 行内标记：
     **粗**  _斜_（也认 *斜*）  ~~删~~  ++下划线++  ==高亮==  ^上标^  ~下标~  {c:#hex|彩色字}
   斜体用下划线而不是星号：粗斜叠加时 ** * * ** 会拼成 ***x***，正则互相打架，
   而 **_x_** 两种标记各管各的。颜色只放行 #hex —— 它会进 HTML style，不能放任意 CSS。 */
const COLOR = /^#[0-9a-fA-F]{3,8}$/

/**
 * 行内标记 → HTML。先 esc 全文本，再把标记换成标签，
 * 行内代码用占位符保护，避免里面的 ** / ~~ 被当成标记。
 */
const inline = s => {
  const codes = []
  let out = esc(s).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`)
  out = out
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/_([^_\n]+)_/g, '<em>$1</em>')
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/~~([^~\n]+)~~/g, '<s>$1</s>')
    .replace(/\+\+([^+\n]+)\+\+/g, '<u>$1</u>')
    .replace(/==([^=\n]+)==/g, '<mark>$1</mark>')
    .replace(/\^([^\^\n]+)\^/g, '<sup>$1</sup>')
    .replace(/~([^~\n]+)~/g, '<sub>$1</sub>')
    .replace(/\{c:(#[0-9a-fA-F]{3,8})\|([^}\n]+)\}/g, (m, color, text) =>
      COLOR.test(color) ? `<span style="color:${color}">${text}</span>` : m)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`)
}

/** frontmatter + 正文 → { meta, body } */
export function parseIssue(raw0) {
  const raw = String(raw0).replace(/^\uFEFF/, '')
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(raw)
  if (!m) throw new Error('缺少 frontmatter（--- 开头）')
  const meta = {}
  for (const line of m[1].split('\n')) {
    if (!line.trim()) continue
    const i = line.indexOf(':')
    const k = line.slice(0, i).trim()
    let v = line.slice(i + 1).trim()
    if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1).split(',').map(s => s.trim().replace(/^["']|["']$/g, ''))
    else v = v.replace(/^["']|["']$/g, '')
    meta[k] = v
  }
  return { meta, body: raw.slice(m[0].length).trim() }
}

export function renderBody(md, { figsDir }) {
  const out = []
  const lines = md.split('\n')
  let i = 0
  const flushPara = buf => {
    if (!buf.length) return
    out.push(`<p>${inline(buf.join(' ').trim())}</p>`)
    buf.length = 0
  }
  let para = []

  while (i < lines.length) {
    const line = lines[i]

    // 图片占位：{{FIG fig1 | 图注}}
    const fig = /^\{\{FIG\s+([\w-]+)\s*\|\s*(.+?)\}\}$/.exec(line.trim())
    if (fig) {
      flushPara(para)
      const file = join(figsDir, `${fig[1]}.svg`)
      let svg
      if (!existsSync(file)) {
        console.warn(`  ! 缺少插图 ${fig[1]}.svg，先用占位框`)
        svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 360" width="700" height="360">' +
          '<rect x="0" y="0" width="700" height="360" fill="#fbf9f4"/>' +
          '<rect x="20" y="20" width="660" height="320" fill="none" stroke="#c15f3c" stroke-dasharray="6 6"/>' +
          '<text x="350" y="188" text-anchor="middle" font-family="monospace" font-size="24" fill="#8c8375">缺图：' + fig[1] + '.svg</text></svg>'
      } else {
        svg = readFileSync(file, 'utf8').replace(/^<\?xml[^>]*\?>\s*/, '').trim()
      }
      out.push(`<figure>\n${svg}\n<figcaption>${esc(fig[2])}</figcaption>\n</figure>`)
      i++
      continue
    }

    // 提示块：:::note 文字
    const note = /^:::note\s*(.+)$/.exec(line.trim())
    if (note) {
      flushPara(para)
      out.push(`<div class="note">${inline(note[1])}</div>`)
      i++
      continue
    }

    // 大字块：:::big 文字（导语 / 金句）
    const big = /^:::big\s*(.+)$/.exec(line.trim())
    if (big) {
      flushPara(para)
      out.push(`<p class="big">${inline(big[1])}</p>`)
      i++
      continue
    }

    // 代码块
    if (/^```/.test(line.trim())) {
      flushPara(para)
      const lang = line.trim().slice(3).trim()
      const buf = []
      i++
      while (i < lines.length && !/^```/.test(lines[i].trim())) buf.push(lines[i++])
      i++
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`)
      continue
    }

    // 标题
    const h2 = /^##\s+(.*)$/.exec(line)
    if (h2) {
      flushPara(para)
      const t = h2[1].trim()
      const num = /^(\d{1,2})\s+(.*)$/.exec(t)
      out.push(num ? `<h2><i>${num[1]}</i>${inline(num[2])}</h2>` : `<h2>${inline(t)}</h2>`)
      i++
      continue
    }

    // 列表
    if (/^[-*]\s+/.test(line.trim())) {
      flushPara(para)
      const items = []
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''))
        i++
      }
      out.push(`<ul>\n${items.map(t => `<li>${inline(t)}</li>`).join('\n')}\n</ul>`)
      continue
    }

    if (!line.trim()) { flushPara(para); i++; continue }
    para.push(line)
    i++
  }
  flushPara(para)
  return out.join('\n\n')
}

const attachTag = attached => attached
  ? `<div class="dl">附：<a download="${esc(attached.name)}" href="data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,${attached.b64}">${esc(attached.name)}</a> <span>（${esc(attached.note)}）</span></div>`
  : ''

export function renderWechat({ meta, body, css, attached }) {
  const metaLine = (meta.meta || []).map(s => `<span>${esc(s)}</span>`).join('')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.lede || '')}">
<style>
${css}
</style>
</head>
<body>
<article class="page">

  <div class="kicker">${esc(meta.kicker || '')}</div>

  <h1>${esc(meta.title)}</h1>

  <p class="lede">${inline(meta.lede || '')}</p>

  <div class="meta">${metaLine}</div>

  ${meta.hero ? body.split('\n\n')[0] : ''}

${body}

  <div class="cta">
    <div class="t">${esc(meta.ctaLabel || '原始仓库')}</div>
    <a href="${esc(meta.ctaUrl || '')}" target="_blank" rel="noopener">${esc(meta.ctaUrl || '')}</a>
    ${attachTag(attached)}
  </div>

  <div class="colophon">
    <span>${esc(meta.colophonLeft || '')}</span>
    <span>${esc(meta.colophonRight || '')}</span>
  </div>

</article>
</body>
</html>
`
}

