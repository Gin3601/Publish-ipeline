// 重新生成新闻类插图，并把其余插图里的硬编码颜色换成主题变量
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { svg, kick, label, box, solid, rule, row, timeline, C } from '../lib/figs.mjs'

const CONTENT = fileURLToPath(new URL('../content/', import.meta.url))

/* ---------------- 文档数据库：封面 ---------------- */
const docCover = svg(700, 176, `
  ${kick(0, 24, 'DOCUMENTDB 1.0')}
  ${label(0, 72, '基于 PostgreSQL 的开源文档数据库', { size: 30, weight: 700 })}
  ${rule(0, 96, 700)}
  ${row([
    ['PostgreSQL 15–18', '容器镜像'],
    ['MongoDB 网络协议', '驱动多数免改'],
    ['MIT 许可', '可商用 / 可托管'],
    ['首个正式版', '含 K8s 操作符'],
  ], { y: 0, h: 0, gap: 16, render: (it, cx, _y, cell) => `
  ${label(cx, 128, it[0], { size: 12.5, family: 'Consolas, monospace' })}
  ${label(cx, 150, it[1], { size: 11, family: 'Consolas, monospace', fill: C.muted })}` })}
  ${solid(336, 112, 2, 48, C.accent2)}
`, 'DocumentDB 1.0 的四个要素')

/* ---------------- 文档数据库：请求路径 ---------------- */
const chain = [['MongoDB 驱动', '无需修改'], ['网关', '协议转换'], ['PostgreSQL 扩展', 'MongoDB API 兼容'], ['PostgreSQL', '15–18']]
const docFig1 = svg(700, 224, `
  ${kick(0, 24, 'FIG 1 · 请求路径')}
  ${row(chain, { y: 64, h: 64, gap: 36, render: (it, cx, cy, cell, h) => {
    const last = it[0] === 'PostgreSQL'
    return `${last ? solid(cx, cy, cell, h, C.accent) : box(cx, cy, cell, h)}
  ${label(cx + 16, cy + 24, it[0], { size: 13, fill: last ? C.paper : C.ink })}
  ${label(cx + 16, cy + 48, it[1], { size: 11, family: 'Consolas, monospace', fill: last ? C.paper : C.muted })}`
  } })}
  ${rule(0, 152, 700)}
  ${label(0, 176, '文档语义存在 PostgreSQL 里；对外仍是 MongoDB 的协议与查询。', { size: 12.5, fill: C.body })}
  ${label(0, 200, '1.0 重点：安全、稳定、索引 / 聚合 / 地理空间修复', { size: 11, family: 'Consolas, monospace', fill: C.muted })}
`, '请求路径：驱动经网关进入 PostgreSQL 扩展')

/* ---------------- 文档数据库：时间线 ---------------- */
const tl = timeline([
  { when: '2025 初', lines: ['微软宣布开源，', '公开架构与实现'] },
  { when: '数月后', lines: ['加入 Linux 基金会，', '多家数据库厂商支持'] },
  { when: '2026.11', lines: ['发布 1.0，', '含 K8s 操作符'] },
], { y: 112 })
const docFig2 = svg(700, 200, `
  ${kick(0, 24, 'FIG 2 · 时间线')}
  ${tl.line}
  ${tl.heads}
  ${tl.dots}
  ${tl.bodies}
  ${label(16, 192, '支持方：AWS · Cockroach Labs · Google · Snowflake · Yugabyte', { size: 11, family: 'Consolas, monospace', fill: C.muted })}
`, '时间线：从开源到 1.0')

/* ---------------- 量子位 5 条：封面 + 一览 ---------------- */
const five = ['数学证明', '智能车', '架构', '医疗', '世界模型']
const cover5 = svg(700, 176, `
  ${kick(0, 24, 'QBITAI · 2026.11.26')}
  ${label(0, 72, '今天值得看的 5 条', { size: 28, weight: 700 })}
  ${rule(0, 96, 700)}
  ${row(five.map((t, i) => [String(i + 1).padStart(2, '0') + ' ' + t]), { y: 0, h: 0, gap: 10, render: (it, cx) =>
    label(cx, 128, it[0], { size: 12, family: 'Consolas, monospace', fill: C.accent2 }) })}
  ${label(0, 152, '每条只留事实：谁做的、关键数字、边界在哪', { size: 12, fill: C.muted })}
`, '今天值得看的 5 条')

const rows5 = [
  ['01', '黎曼猜想证明瘦身', '1500 万 → 7.6 万行'],
  ['02', '蔚来世界模型 3.0', '训练 ×5 / 时延 −50%'],
  ['03', 'Loop 架构', '显存 −98%'],
  ['04', 'LingSante Pulse', '150 种病 / 6 年'],
  ['05', 'ABot-World 0.5', 'WBench 物理性第一'],
]
const overview = (rows, h, title = 'FIG 1 · 一览') => svg(700, h, `
  ${kick(0, 24, title)}
  ${rows.map((r, i) => {
    const y = 64 + i * 32
    return `${label(28, y, r[0], { size: 11, family: 'Consolas, monospace', fill: C.muted })}
  ${label(52, y, r[1], { size: 13 })}
  ${label(700, y, r[2], { size: 11.5, family: 'Consolas, monospace', fill: C.accent2 })}`.replace('x="700"', 'x="700" text-anchor="end"')
  }).join('\n  ')}
  ${rule(0, 40, 700)}
`, '一览')

const rows10 = rows5.concat([
  ['06', '沈向洋：非共识', '约 5000 人'],
  ['07', 'Claude Opus 5.6', '效率 2–3×'],
  ['08', 'Claude Code 三人组', '重聚 OpenAI'],
  ['09', '智元灵心', '3 万智能体'],
  ['10', 'OceanBase OceanLake', 'MCP ×13.36'],
])


/* ---------------- anthropic-skills：4 张，统一 700 宽、0 边距 ---------------- */
const groups = [
  ['4', '文档', ['docx', 'pptx', 'pdf', 'xlsx'], true],
  ['7', '设计', ['canvas-design', 'algorithmic-art', 'theme-factory', 'brand-guidelines', 'frontend-design', 'web-artifacts-builder', 'slack-gif-creator'], false],
  ['4', '开发', ['mcp-builder', 'webapp-testing', 'skill-creator', 'claude-api'], false],
  ['4', '写作与沟通', ['internal-comms', 'doc-coauthoring', 'academy-guide', 'discernment-nudge'], false],
]

const dots19 = Array.from({ length: 19 }, (_, i) => {
  const col = i % 10, row = Math.floor(i / 10)
  return `<rect x="${464 + col * 24}" y="${40 + row * 24}" width="14" height="14" fill="${C.accent}" opacity="0.85"/>`
}).join('')

const skCover = svg(700, 232, `
  ${kick(0, 24, 'GITHUB.COM/ANTHROPICSSKILLS')}
  ${dots19}
  ${label(0, 152, '19', { size: 104, weight: 200, fill: C.accent })}
  ${label(112, 152, '个 skill', { size: 26, fill: C.ink })}
  ${rule(0, 176, 700)}
  ${label(0, 212, '一个文件夹，一份 SKILL.md', { size: 26, weight: 700 })}
`, '题图：19 个 skill')

const buildGroups = (list, startY) => {
  let y = startY
  const body = list.map(([n, name, items, isDoc]) => {
    const header = `${label(0, y, n, { size: 15, family: 'Consolas, monospace', fill: C.accent })}
  ${label(28, y, name, { size: 23, weight: 700 })}`
    const rows = Math.ceil(items.length / 3)
    const chips = items.map((it, i) => {
      const col = i % 3, row = Math.floor(i / 3)
      const cx = col * 240, cy = y + 24 + row * 40
      const filled = isDoc
      return `${filled ? solid(cx, cy, 220, 32, C.accent) : box(cx, cy, 220, 32)}
  ${label(cx + 16, cy + 21, it, { size: 14, family: 'Consolas, monospace', fill: filled ? C.paper : C.body })}`
    }).join('\n  ')
    const out = `${header}\n  ${chips}`
    y += 24 + rows * 40 + 24
    return out
  }).join('\n  ')
  return { body, end: y }
}

const gA = buildGroups(groups.slice(0, 2), 120)
const skFig1 = svg(700, gA.end + 8, `
  ${label(0, 40, '19 个技能，前两组', { size: 26, weight: 700 })}
  ${label(0, 64, 'skills/ · 文档 4 / 设计 7', { size: 13, family: 'Consolas, monospace', fill: C.muted })}
  ${rule(0, 88, 700)}
  ${gA.body}
`, '图一：文档与设计')

const gB = buildGroups(groups.slice(2), 120)
const skFig1b = svg(700, gB.end + 8, `
  ${label(0, 40, '19 个技能，后两组', { size: 26, weight: 700 })}
  ${label(0, 64, 'skills/ · 开发 4 / 写作与沟通 4', { size: 13, family: 'Consolas, monospace', fill: C.muted })}
  ${rule(0, 88, 700)}
  ${gB.body}
`, '图一（续）：开发与写作')

const tree = [
  ['docx/', 0], ['├── SKILL.md', 1], ['├── scripts/', 1], ['│   ├── validate.py', 2],
  ['│   ├── merge_runs.py', 2], ['│   └── comment.py', 2], ['└── LICENSE.txt', 1],
]
const treeLines = tree.map(([l, depth]) =>
  label(depth * 16, 120 + tree.indexOf(tree.find(x => x[0] === l)) * 24, l, { size: 14, family: 'Consolas, monospace', fill: depth === 0 ? C.ink : C.body })).join('\n  ')

const skFig2 = svg(700, 344, `
  ${label(0, 40, '一个技能的结构', { size: 26, weight: 700 })}
  ${label(0, 64, '以 docx 为例', { size: 13, family: 'Consolas, monospace', fill: C.muted })}
  ${rule(0, 88, 700)}
  ${label(0, 112, '目录', { size: 12, family: 'Consolas, monospace', fill: C.muted })}
  ${treeLines}
  ${box(384, 96, 312, 128)}
  ${label(400, 120, 'SKILL.md 开头', { size: 12, family: 'Consolas, monospace', fill: C.accent2 })}
  ${label(400, 152, 'description 写清', { size: 14 })}
  ${label(400, 176, '什么时候用，', { size: 14 })}
  ${label(400, 200, 'agent 才会在需要时读进来。', { size: 14 })}
  ${label(0, 296, 'scripts/ 里的脚本是可选加强项：文档技能用它做 OOXML 校验、合并 run、写批注。', { size: 12.5, fill: C.body })}
`, '图二：一个技能的结构')

const tri = [
  ['Claude Code', '两行命令', ['/plugin marketplace add anthropics/skills', '/plugin install document-skills@anthropic-agent-skills']],
  ['Claude.ai', '默认就有', ['付费版已内置这批示例技能；自己写的走技能上传。']],
  ['其他 agent', '放进目录', ['丢进 skills/ 目录即可，比如 DeepSeek Harness。']],
]
let ty = 104
const triBlocks = tri.map(([name, note, lines]) => {
  const head = `${label(0, ty, name, { size: 20, weight: 700 })}
  ${label(200, ty, note, { size: 12, family: 'Consolas, monospace', fill: C.accent2 })}`
  const body = lines.map((l, i) =>
    label(0, ty + 24 + i * 24, l, { size: 13, family: 'Consolas, monospace', fill: C.body })).join('\n  ')
  const out = `${head}\n  ${body}`
  ty += 24 + lines.length * 24 + 32
  return out
}).join('\n  ')

const skFig3 = svg(700, ty + 16, `
  ${label(0, 40, '三种入口', { size: 26, weight: 700 })}
  ${label(0, 64, 'Claude Code / Claude.ai / 任意 agent', { size: 13, family: 'Consolas, monospace', fill: C.muted })}
  ${rule(0, 88, 700)}
  ${triBlocks}
`, '图三：三种入口')

const out = {
  'anthropic-skills': { 'cover.svg': skCover, 'fig1.svg': skFig1, 'fig1b.svg': skFig1b, 'fig2.svg': skFig2, 'fig3.svg': skFig3 },
  '2026-11-26-documentdb-1-0': { 'cover.svg': docCover, 'fig1.svg': docFig1, 'fig2.svg': docFig2 },
  '2026-11-26-qbitai-5': { 'cover.svg': cover5, 'overview.svg': overview(rows5, 248) },
  '2026-11-26-qbitai-10': { 'cover.svg': cover5.replace('今天值得看的 5 条', '今天 10 条：从研究到落地'), 'overview.svg': overview(rows10, 408, 'FIG 1 · 10 条一览') },
}

for (const [slug, files] of Object.entries(out)) {
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(CONTENT, slug, 'figs', name), content, 'utf8')
  }
  console.log('regenerated figs:', slug, Object.keys(files).join(','))
}

/* ---------------- 其余插图：硬编码色 → 主题变量 ---------------- */
const MAP = [
  [/#fdfbf7/gi, 'var(--paper)'],
  [/#fff(?:fff)?\b/gi, 'var(--paper)'],
  [/#17150f/gi, 'var(--ink)'],
  [/#0a0a0a/gi, 'var(--ink)'],
  [/#262219|#5c5548|#2b2620|#1c1c1c/gi, 'var(--body)'],
  [/#8c8375|#8a8a86|#5a5a5a/gi, 'var(--muted)'],
  [/#e7ded0|#e4e4e0|#efe8db/gi, 'var(--hair)'],
  [/#c15f3c|#002fa7|#a6322a|#b03a2e/gi, 'var(--accent)'],
  [/#3a352a|#1c1c1c|#262219|#2b2620/gi, 'var(--body)'],
  [/#d9d1c1|#e3dccd/gi, 'var(--hair)'],
  [/#f7f2e8|#fbf3ee/gi, 'var(--wash)'],
  [/#fbf9f4|#faf7f1/gi, 'var(--paper)'],
]
let migrated = 0
for (const slug of readdirSync(CONTENT)) {
  const dir = join(CONTENT, slug, 'figs')
  let files = []
  try { files = readdirSync(dir).filter(f => f.endsWith('.svg')) } catch { continue }
  for (const f of files) {
    const p = join(dir, f)
    let s = readFileSync(p, 'utf8')
    const before = s
    for (const [re, to] of MAP) s = s.replace(re, to)
    if (s !== before) { writeFileSync(p, s, 'utf8'); migrated++ }
  }
}
console.log('color-token migration:', migrated, 'files')

