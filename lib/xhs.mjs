import { readFileSync } from 'node:fs'

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const mono = s => `<code>${esc(s)}</code>`

const matrix = ({ total = 19, filled = 4 }) => {
  const cells = []
  for (let i = 0; i < total; i++) cells.push(`<span${i < filled ? ' class="f"' : ''}></span>`)
  return `<div class="x-matrix">${cells.join('')}</div>`
}

const rowsHTML = rows => rows.map(([lb, tx]) =>
  `<div class="x-row"><span class="lb">${esc(lb)}</span><span class="tx">${tx}</span></div>`).join('\n')

const codeHTML = (lines, cls = '') => {
  const body = lines.map(([text, kind]) => {
    const t = esc(text)
    return kind === 'k' ? `<span class="k">${t}</span>` : t
  }).join('\n')
  return `<div class="x-code ${cls}">${body}</div>`
}

const stripHTML = (items, mt = 'var(--sp-4)') => `<div class="x-strip" style="margin-top:${mt};">${items.map(([b, label]) =>
  `<span>${b ? `<b>${esc(b)}</b> ` : ''}${esc(label)}</span>`).join('')}</div>`

/* 所有卡的第一块内容统一从同一条线起（--sp-8），靠字号差拉层次，不靠间距差。
   这样左右滑卡时标题不会上下跳。 */
const CARD = {
  cover: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:var(--sp-9);">
      <div class="x-num">${esc(c.num)}</div>
      ${c.lines.map((l, i) => `<div class="x-h1" style="margin-top:${i === 0 ? 'var(--sp-3)' : 'var(--sp-1)'};">${esc(l)}</div>`).join('\n      ')}
    </div>
    ${matrix(c.matrix || {})}
    <div class="x-matrix-cap">${esc(c.matrixCap)}</div>
    <div class="x-grow"></div>
    <div class="x-lead" style="max-width:860px;">${esc(c.lead)}</div>
    ${stripHTML(c.strip, 'var(--sp-4)')}`,

  what: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:var(--sp-8);">
      <div class="x-h2">${esc(c.eye)}</div>
      <div class="x-h1" style="margin-top:var(--sp-1);">${esc(c.big)}</div>
    </div>
    <div class="x-ledger" style="margin-top:var(--sp-7);">
      ${rowsHTML(c.rows)}
    </div>
    ${c.code ? `<div class="x-code sm" style="margin-top:var(--sp-6);">${esc(c.code)}</div>` : ''}
    ${c.url ? `<div class="x-small" style="margin-top:var(--sp-2);">原文 · ${esc(c.url)}</div>` : ''}
    ${c.strip ? stripHTML(c.strip) : ''}
    <div class="x-grow"></div>
    <div class="x-small">${esc(c.foot)}</div>`,

  list: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:var(--sp-8);">
      <div class="x-h1">${esc(c.title)}</div>
      <div class="x-lead" style="margin-top:var(--sp-3);">${esc(c.lead)}</div>
    </div>
    <div class="x-grid2 fill" style="margin-top:var(--sp-6);">
      ${c.cells.map(cell => `
      <div class="x-cell${cell.hot ? ' hot' : ''}">
        <div class="g"><span class="n">${cell.n}</span><span class="t">${esc(cell.t)}</span></div>
        <div class="names">${cell.names.map(esc).join(' / ')}</div>
      </div>`).join('')}
    </div>
    <div class="x-rule" style="margin:var(--sp-5) 0 var(--sp-3);"></div>
    <div class="x-body" style="max-width:880px;">${esc(c.body)}</div>
    <div class="x-small" style="margin-top:var(--sp-3);">${esc(c.note)}</div>
    ${stripHTML(c.strip, 'var(--sp-4)')}`,

  code: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:var(--sp-8);"><div class="x-h1">${esc(c.title)}</div></div>
    <div style="margin-top:var(--sp-4);">${codeHTML(c.code)}</div>
    <div class="x-ledger fill" style="margin-top:var(--sp-5);">${rowsHTML(c.rows)}</div>
    <div class="x-grow"></div>
    ${c.strip ? stripHTML(c.strip, 'var(--sp-4)') : ""}
    <div class="x-small" style="margin-top:var(--sp-3);">${esc(c.foot)}</div>`,

  install: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:var(--sp-8);">
      <div class="x-h1">${esc(c.title)}</div>
      <div class="x-lead" style="margin-top:var(--sp-2);">${esc(c.lead)}</div>
    </div>
    <div class="x-ledger" style="margin-top:var(--sp-5);">
      ${c.rows.map(r => `
      <div class="x-row">
        <span class="lb">${esc(r.lb)}</span>
        <span class="tx">${r.cmds ? r.cmds.map(mono).join('') : esc(r.tx)}</span>
      </div>`).join('')}
    </div>
    ${c.dirs ? `<div style="margin-top:var(--sp-5);">${codeHTML(c.dirs.map(l => [l, 'p']), 'sm')}</div>` : ''}
    <div class="x-grow"></div>
    <div class="x-notes">${c.notes.map(([h, b]) =>
      `<div class="x-note"><div class="h">${esc(h)}</div><div class="b">${esc(b)}</div></div>`).join('')}</div>`,

  data: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:var(--sp-8);"><div class="x-h1">${esc(c.title)}</div></div>
    <div class="x-kpi" style="margin-top:var(--sp-5);">
      ${c.kpis.map(([v, l]) => `<div class="r"><span class="v">${esc(v)}</span><span class="l">${esc(l)}</span></div>`).join('')}
    </div>
    <div class="x-notes" style="margin-top:var(--sp-6);">${c.notes.map(([h, b]) =>
      `<div class="x-note"><div class="h">${esc(h)}</div><div class="b">${esc(b)}</div></div>`).join('')}</div>
    <div class="x-small" style="margin-top:auto;">${esc(c.foot)}</div>`,

  item: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:var(--sp-6); display:flex; align-items:baseline; gap:var(--sp-4);">
      <div class="x-num" style="font-size:188px; line-height:160px; margin-left:-.02em;">${esc(c.num)}</div>
      <div style="flex:1; min-width:0;"><div class="x-h1" style="font-size:76px; line-height:88px;">${esc(c.title)}</div></div>
    </div>
    ${c.lead ? `<div class="x-lead" style="margin-top:var(--sp-4); font-size:34px; line-height:48px;">${esc(c.lead)}</div>` : ''}
    ${c.kpis && c.kpis.length ? `<div class="x-kpi fill" style="margin-top:var(--sp-5);">${c.kpis.map(([v, l]) => `<div class="r"><span class="v">${esc(v)}</span><span class="l">${esc(l)}</span></div>`).join('')}</div>` : ''}
    ${c.facts && c.facts.length ? `<div class="x-rule" style="margin:var(--sp-4) 0 var(--sp-3);"></div>
    <div class="x-body">${c.facts.map(f => '· ' + esc(f)).join('<br>')}</div>` : ''}
    ${c.kpis && c.kpis.length ? '' : '<div class="x-grow"></div>'}
    <div class="x-small">${esc(c.foot)}</div>`,

  source: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:var(--sp-8);">
      <div class="x-h2" style="color:var(--text-helper);">${esc(c.label)}</div>
      <div class="x-h1" style="margin-top:var(--sp-3); font-size:78px; line-height:88px;">${c.url.map(esc).join('<br>')}</div>
    </div>
    <div class="x-ledger" style="margin-top:var(--sp-7);">${rowsHTML(c.rows)}</div>
    ${c.notes ? `<div class="x-notes" style="margin-top:var(--sp-6);">${c.notes.map(([h, b]) => `<div class="x-note"><div class="h">${esc(h)}</div><div class="b">${esc(b)}</div></div>`).join("")}</div>` : ""}
    <div class="x-grow"></div>
    <div class="x-accentbar"><span class="a">${esc(c.bar[0])}</span><span class="b">${esc(c.bar[1])}</span></div>`
}

export function renderXhs(spec, css) {
  const posters = spec.cards.map((card, i) => {
    const id = card.id || `xhs-${String(i + 1).padStart(2, '0')}-${card.type}`
    return `<section class="poster type-${card.type}" id="${id}">
  <div class="content">${CARD[card.type](card)}
  </div>
</section>`
  }).join('\n\n')

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>${esc(spec.kicker)} · 小红书图文</title>
<!-- 不引 Google Fonts：国内常拉不到，等不到字体就会整版飘。字体栈在 templates/xhs.css 里，全部用本机字体。 -->
<style>
${css}
</style>
</head>
<body>
<div class="wrap">
${posters}
</div>
</body>
</html>
`
}

/* capture 专用覆盖：去掉预览页的灰底/外边距，让 7 张卡严丝合缝地叠成一列，
   渲染脚本才能按 i*1440 切。用追加样式而不是字符串替换，改上面的 CSS 不会把这里带崩。 */
const CAPTURE_CSS = `
body{background:var(--paper);}
.wrap{padding:0; display:flex; flex-direction:column; gap:0; align-items:flex-start;}
`

/** 把 7 张卡摊平到一页，供 Chrome 一次性截图后切片 */
export function renderCapture(spec, css) {
  return renderXhs(spec, css + CAPTURE_CSS)
}

export function cardIds(spec) {
  return spec.cards.map((c, i) => c.id || `xhs-${String(i + 1).padStart(2, '0')}-${c.type}`)
}

export function readJson(p) { return JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, '')) }


