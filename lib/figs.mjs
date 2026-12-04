// SVG 插图工具：统一 8px 网格、只用 CSS 变量取色（跟随主题）
// 约定：画布宽 700；文字基线落在 8 的倍数上；内边距 16；色值一律 var(--…)
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/* 字体栈和卡片保持一致：本机优先，mono 栈里保留中文字体，
   否则「栏目 / 主题」这类中文会掉到宋体。 */
const SANS = "'Noto Sans SC','Microsoft YaHei','PingFang SC',sans-serif"
const MONO = "'JetBrains Mono','Cascadia Mono',Consolas,'Noto Sans SC',monospace"

const PAD = 16

export const C = {
  paper: 'var(--paper)',
  ink: 'var(--ink)',
  body: 'var(--body)',
  muted: 'var(--muted)',
  hair: 'var(--hair)',
  accent: 'var(--accent)',
  accent2: 'var(--accent-2)',
}

/* ---------- 文字宽度估算：只用来防溢出，不追求逐字精确 ---------- */
const CJK = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/
const charW = (ch, size) => CJK.test(ch) ? size : size * 0.56
export const textW = (s, size) => [...s].reduce((n, ch) => n + charW(ch, size), 0)

/** 超宽就截断加省略号，保证永远画得下 */
export const fit = (s, size, max) => {
  if (textW(s, size) <= max) return s
  let out = '', n = 0
  for (const ch of s) {
    const w = charW(ch, size)
    if (n + w > max - size) break
    out += ch; n += w
  }
  return out + '…'
}

/** 画布：纸色底；body 自行负责内容 */
export const svg = (w, h, body, label = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img"${label ? ` aria-label="${esc(label)}"` : ''}>
  <rect width="${w}" height="${h}" fill="${C.paper}"/>
${body}
</svg>
`

export const kick = (x, y, text, { maxWidth } = {}) => {
  const t = maxWidth ? fit(text, 11, maxWidth) : text
  return `<text x="${x}" y="${y}" font-family="${MONO}" font-size="11" letter-spacing="2" fill="${C.muted}">${esc(t)}</text>`
}

export const label = (x, y, text, { size = 13, fill = C.ink, weight = '', family = SANS, anchor = 'start', maxWidth } = {}) => {
  const t = maxWidth ? fit(text, size, maxWidth) : text
  const a = anchor === 'middle' ? ' text-anchor="middle"' : anchor === 'end' ? ' text-anchor="end"' : ''
  return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}"${a}${weight ? ` font-weight="${weight}"` : ''} fill="${fill}">${esc(t)}</text>`
}

export const box = (x, y, w, h, { fill = C.paper, stroke = C.hair, dash = '' } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`

export const solid = (x, y, w, h, fill = C.accent) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`

export const rule = (x1, y, x2, color = C.hair) =>
  `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${color}"/>`

export const arrow = (x1, x2, y, color = C.muted) =>
  `<g stroke="${color}" stroke-width="1" fill="none"><line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"/><path d="M${x2 - 6} ${y - 4} ${x2} ${y} ${x2 - 6} ${y + 4}"/></g>`

/** 四格流程/矩阵：等宽等高、间距均分。
    默认落在安全区 [PAD, w-PAD] 内，和 timeline 用同一个基准；
    需要通栏出血时显式传 x:0, w:700。 */
export function row(items, { x = PAD, y = 64, w = 700 - PAD * 2, h = 64, gap = 36, render } = {}) {
  const n = items.length
  const cell = (w - gap * (n - 1)) / n
  return items.map((it, i) => {
    const cx = Math.round(x + i * (cell + gap))
    const cw = i === n - 1 ? Math.round(x + w) - cx : Math.round(cell)
    return render ? render(it, cx, y, cw, h) : ''
  }).join('\n  ')
}

/** 时间线：节点均分；首尾用 start/end 锚贴住内边距，中间用 middle 居中在节点上。
    文字一律按列宽截断，保证不会顶出画布。 */
export function timeline(nodes, { y = 112, w = 700, pad = PAD } = {}) {
  const n = nodes.length
  const step = (w - pad * 2) / Math.max(1, n - 1)
  const colMax = Math.max(40, step - 24)   /* 列宽减去半格呼吸，截断上限 */
  const at = i => pad + i * step

  const dots = nodes.map((n2, i) => `<circle cx="${at(i)}" cy="${y}" r="5" fill="${C.accent}"/>`).join('')

  const heads = nodes.map((node, i) => {
    const anchor = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'
    const x = i === 0 ? pad : i === n - 1 ? w - pad : at(i)
    return label(x, y - 24, node.when, { size: 11, family: MONO, fill: C.muted, anchor, maxWidth: colMax })
  }).join('')

  const bodies = nodes.map((node, i) => {
    const anchor = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'
    const x = i === 0 ? pad : i === n - 1 ? w - pad : at(i)
    return node.lines.map((l, k) =>
      label(x, y + 32 + k * 24, l, { size: 13, anchor, maxWidth: colMax })).join('')
  }).join('')

  return { line: rule(pad, y, w - pad), dots, heads, bodies }
}

/* ---------- 自检：把 SVG 当文本审，抓越界和溢出 ---------- */
export function auditSvg(text) {
  const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(text)
  if (!vb) return ['缺 viewBox']
  const W = +vb[1], H = +vb[2]
  const bad = []
  for (const m of text.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
    const a = m[1]
    const body = m[2].replace(/&[a-z]+;/g, '占')
    const x = +(/\bx="(-?[\d.]+)"/.exec(a)?.[1] ?? NaN)
    const y = +(/\by="(-?[\d.]+)"/.exec(a)?.[1] ?? NaN)
    const size = +(/\bfont-size="([\d.]+)"/.exec(a)?.[1] ?? 13)
    const anchor = /text-anchor="(\w+)"/.exec(a)?.[1] ?? 'start'
    const w = textW(body, size)
    let l = x, r = x + w
    if (anchor === 'middle') { l = x - w / 2; r = x + w / 2 }
    if (anchor === 'end') { l = x - w; r = x }
    if (l < PAD - 1 || r > W - PAD + 1 || y < PAD || y > H - PAD) {
      bad.push(`文字「${body.slice(0, 12)}」越界（x ${l.toFixed(0)}..${r.toFixed(0)} / y ${y}，画布 ${W}×${H}）`)
    }
  }
  for (const m of text.matchAll(/<rect\b([^>]*)\/>/g)) {
    const a = m[1]
    const x = +(/\bx="(-?[\d.]+)"/.exec(a)?.[1] ?? 0)
    const y = +(/\by="(-?[\d.]+)"/.exec(a)?.[1] ?? 0)
    const w = +(/\bwidth="(-?[\d.]+)"/.exec(a)?.[1] ?? 0)
    const h = +(/\bheight="(-?[\d.]+)"/.exec(a)?.[1] ?? 0)
    if (x < 0 || y < 0 || x + w > W || y + h > H) bad.push(`矩形越界（${x},${y} ${w}×${h}）`)
  }
  return bad
}
