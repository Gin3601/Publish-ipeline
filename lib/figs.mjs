// SVG 插图工具：统一 8px 网格、只用 CSS 变量取色（跟随主题）
// 约定：画布宽 700；文字基线落在 8 的倍数上；内边距 16；色值一律 var(--…)
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const SANS = 'Microsoft YaHei, PingFang SC, sans-serif'
const MONO = 'Consolas, monospace'

export const C = {
  paper: 'var(--paper)',
  ink: 'var(--ink)',
  body: 'var(--body)',
  muted: 'var(--muted)',
  hair: 'var(--hair)',
  accent: 'var(--accent)',
  accent2: 'var(--accent-2)',
}

/** 画布：默认纸色底 + 细边框，随主题变 */
export const svg = (w, h, body, label = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img"${label ? ` aria-label="${esc(label)}"` : ''}>
  <rect width="${w}" height="${h}" fill="${C.paper}"/>
${body}
</svg>
`

export const kick = (x, y, text) =>
  `<text x="${x}" y="${y}" font-family="${MONO}" font-size="11" letter-spacing="2" fill="${C.muted}">${esc(text)}</text>`

export const label = (x, y, text, { size = 13, fill = C.ink, weight = '', family = SANS } = {}) =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}"${weight ? ` font-weight="${weight}"` : ''} fill="${fill}">${esc(text)}</text>`

export const box = (x, y, w, h, { fill = C.paper, stroke = C.hair, dash = '' } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`

export const solid = (x, y, w, h, fill = C.accent) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`

export const rule = (x1, y, x2, color = C.hair) =>
  `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${color}"/>`

export const arrow = (x1, x2, y, color = C.muted) =>
  `<g stroke="${color}" stroke-width="1" fill="none"><line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"/><path d="M${x2 - 6} ${y - 4} ${x2} ${y} ${x2 - 6} ${y + 4}"/></g>`

/** 四格流程/矩阵：等宽等高、间距均分，保证左右端点对齐画布 0..w */
export function row(items, { x = 0, y = 64, w = 700, h = 64, gap = 36, render } = {}) {
  const n = items.length
  const cell = Math.floor((w - gap * (n - 1)) / n)
  return items.map((it, i) => {
    const cx = x + i * (cell + gap)
    return render ? render(it, cx, y, cell, h) : ''
  }).join('\n  ')
}

/** 时间线：三个节点均分，首尾留 16 内边距 */
export function timeline(nodes, { y = 112, w = 700 } = {}) {
  const pad = 16
  const step = (w - pad * 2) / (nodes.length - 1)
  const dots = nodes.map((n, i) => `<circle cx="${pad + i * step}" cy="${y}" r="5" fill="${C.accent}"/>`).join('')
  const heads = nodes.map((n, i) =>
    label(pad + i * step - 12, y - 24, n.when, { size: 11, family: MONO, fill: C.muted })).join('')
  const bodies = nodes.map((n, i) =>
    n.lines.map((l, k) => label(pad + i * step - 12, y + 32 + k * 24, l, { size: 13 })).join('')).join('')
  return { line: rule(pad, y, w - pad), dots, heads, bodies }
}
