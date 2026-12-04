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

const stripHTML = items => `<div class="x-strip">${items.map(([b, label]) =>
  `<span>${b ? `<b>${esc(b)}</b> ` : ''}${esc(label)}</span>`).join('')}</div>`

const CARD = {
  cover: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:72px;">
      <div class="x-num">${esc(c.num)}</div>
      ${c.lines.map((l, i) => `<div class="x-h1" style="margin-top:${i === 0 ? 28 : 6}px;">${esc(l)}</div>`).join('\n      ')}
    </div>
    ${matrix(c.matrix || {})}
    <div class="x-matrix-cap">${esc(c.matrixCap)}</div>
    <div class="x-grow"></div>
    <div class="x-lead" style="max-width:860px;">${esc(c.lead)}</div>
    ${stripHTML(c.strip)}`,

  what: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:80px;">
      <div class="x-h2">${esc(c.eye)}</div>
      <div class="x-h1" style="margin-top:10px;">${esc(c.big)}</div>
    </div>
    <div class="x-ledger" style="margin-top:56px;">
      ${rowsHTML(c.rows)}
    </div>
    ${c.code ? `<div class="x-code sm" style="margin-top:44px;">${esc(c.code)}</div>` : ''}
    ${c.url ? `<div class="x-small" style="margin-top:16px;">原文 · ${esc(c.url)}</div>` : ''}
    ${c.strip ? stripHTML(c.strip) : ''}
    <div class="x-grow"></div>
    <div class="x-small">${esc(c.foot)}</div>`,

  list: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:64px;">
      <div class="x-h1">${esc(c.title)}</div>
      <div class="x-lead" style="margin-top:20px;">${esc(c.lead)}</div>
    </div>
    <div class="x-grid2" style="margin-top:48px;">
      ${c.cells.map(cell => `
      <div class="x-cell${cell.hot ? ' hot' : ''}">
        <div class="g"><span class="n">${cell.n}</span><span class="t">${esc(cell.t)}</span></div>
        <div class="names">${cell.names.map(esc).join(' / ')}</div>
      </div>`).join('')}
    </div>
    <div class="x-rule" style="margin:44px 0 26px;"></div>
    <div class="x-body" style="max-width:880px;">${esc(c.body)}</div>
    <div class="x-small" style="margin-top:22px;">${esc(c.note)}</div>
    ${stripHTML(c.strip)}`,

  code: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:72px;"><div class="x-h1">${esc(c.title)}</div></div>
    ${codeHTML(c.code)}
    <div class="x-ledger" style="margin-top:44px;">${rowsHTML(c.rows)}</div>
    <div class="x-grow"></div>
    ${c.strip ? stripHTML(c.strip) : ""}
    <div class="x-small" style="margin-top:22px;">${esc(c.foot)}</div>`,

  install: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:64px;">
      <div class="x-h1">${esc(c.title)}</div>
      <div class="x-lead" style="margin-top:18px;">${esc(c.lead)}</div>
    </div>
    <div class="x-ledger" style="margin-top:44px;">
      ${c.rows.map(r => `
      <div class="x-row">
        <span class="lb">${esc(r.lb)}</span>
        <span class="tx">${r.cmds ? r.cmds.map(mono).join('') : esc(r.tx)}</span>
      </div>`).join('')}
    </div>
    ${c.dirs ? codeHTML(c.dirs.map(l => [l, 'p']), 'sm') : ''}
    <div class="x-grow"></div>
    <div class="x-notes">${c.notes.map(([h, b]) =>
      `<div class="x-note"><div class="h">${esc(h)}</div><div class="b">${esc(b)}</div></div>`).join('')}</div>`,

  data: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:64px;"><div class="x-h1">${esc(c.title)}</div></div>
    <div class="x-kpi" style="margin-top:40px;">
      ${c.kpis.map(([v, l]) => `<div class="r"><span class="v">${esc(v)}</span><span class="l">${esc(l)}</span></div>`).join('')}
    </div>
    <div class="x-notes" style="margin-top:52px;">${c.notes.map(([h, b]) =>
      `<div class="x-note"><div class="h">${esc(h)}</div><div class="b">${esc(b)}</div></div>`).join('')}</div>
    <div class="x-small" style="margin-top:auto;">${esc(c.foot)}</div>`,

  item: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:44px; display:flex; align-items:flex-start; gap:30px;">
      <div class="x-num" style="font-size:188px;">${esc(c.num)}</div>
      <div style="flex:1; min-width:0; padding-top:28px;"><div class="x-h1" style="font-size:76px;">${esc(c.title)}</div></div>
    </div>
    ${c.lead ? `<div class="x-lead" style="margin-top:34px; font-size:34px;">${esc(c.lead)}</div>` : ''}
    ${c.kpis && c.kpis.length ? `<div class="x-kpi" style="margin-top:40px;">${c.kpis.map(([v, l]) => `<div class="r"><span class="v">${esc(v)}</span><span class="l">${esc(l)}</span></div>`).join('')}</div>` : ''}
    ${c.facts && c.facts.length ? `<div class="x-rule" style="margin:34px 0 22px;"></div>
    <div class="x-body" style="font-size:26px; line-height:1.75;">${c.facts.map(f => '· ' + esc(f)).join('<br>')}</div>` : ''}
    <div class="x-grow"></div>
    <div class="x-small">${esc(c.foot)}</div>`,

  source: c => `
    <div class="x-top"><span class="x-kick">${esc(c.kicker)}</span><span class="x-meta">${esc(c.meta)}</span></div>
    <div style="margin-top:92px;">
      <div class="x-h2" style="color:var(--text-helper);">${esc(c.label)}</div>
      <div class="x-h1" style="margin-top:20px; font-size:78px;">${c.url.map(esc).join('<br>')}</div>
    </div>
    <div class="x-ledger" style="margin-top:64px;">${rowsHTML(c.rows)}</div>
    ${c.notes ? `<div class="x-notes" style="margin-top:52px;">${c.notes.map(([h, b]) => `<div class="x-note"><div class="h">${esc(h)}</div><div class="b">${esc(b)}</div></div>`).join("")}</div>` : ""}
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
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@200;300;400;500;600&family=JetBrains+Mono:wght@400;500&family=Noto+Sans+SC:wght@200;300;400;500;700&display=swap" rel="stylesheet">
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

/** 把 7 张卡摊平到一页，供 Chrome 一次性截图后切片 */
export function renderCapture(spec, css) {
  const html = renderXhs(spec, css)
  return html
    .replace('body{background:#8f8f8f;', 'body{background:#fafaf8;')
    .replace('.wrap{padding:40px; display:flex; flex-direction:column; gap:40px; align-items:flex-start;}',
             '.wrap{padding:0; display:flex; flex-direction:column; gap:0; align-items:flex-start;}')
}

export function cardIds(spec) {
  return spec.cards.map((c, i) => c.id || `xhs-${String(i + 1).padStart(2, '0')}-${c.type}`)
}

export function readJson(p) { return JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, '')) }


