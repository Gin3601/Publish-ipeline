import { mkdirSync, writeFileSync } from "node:fs"
import { svg, kick, label, box, solid, rule, C } from "../lib/figs.mjs"

const base = "C:/LLS/资料整理/推文-anthropic-skills/pipeline/content/2026-11-27-gsap-skills/figs"
mkdirSync(base, { recursive: true })

/* 题图：8 / 9.2 万字 / MIT + 8 个方块 */
const squares = Array.from({ length: 8 }, (_, i) =>
  `<rect x="${464 + (i % 4) * 40}" y="${40 + Math.floor(i / 4) * 40}" width="28" height="28" fill="${C.accent}" opacity="${0.9 - (i % 4) * 0.12}"/>`).join('')
const cover = svg(700, 232, `
  ${kick(0, 24, 'GREENSOCK/GSAP-SKILLS')}
  ${squares}
  ${label(0, 152, '8', { size: 104, weight: 200, fill: C.accent })}
  ${label(72, 152, '个技能', { size: 26 })}
  ${label(196, 152, '9.2 万字', { size: 20, fill: C.muted })}
  ${rule(0, 176, 700)}
  ${label(0, 212, '教 agent 怎么写对 GSAP 动画', { size: 26, weight: 700 })}
`, '题图：8 个技能')

/* 图一：8 个技能与体量（两列，左名右量） */
const skills = [
  ['gsap-core', '核心 API · to/from/fromTo', '14,678', '255'],
  ['gsap-timeline', '时间线 · 位置参数', '4,338', '108'],
  ['gsap-scrolltrigger', '滚动联动 · pin/scrub', '18,298', '297'],
  ['gsap-plugins', '插件 · Flip/SplitText', '21,477', '434'],
  ['gsap-utils', '工具函数 · clamp/random', '12,051', '285'],
  ['gsap-react', 'useGSAP · context', '6,531', '136'],
  ['gsap-performance', '性能 · transform', '4,105', '80'],
  ['gsap-frameworks', 'Vue / Svelte', '10,563', '267'],
]
const rows = skills.map((s, i) => {
  const y = 128 + i * 40
  const hot = s[0] === 'gsap-plugins'
  return `${hot ? solid(0, y - 26, 700, 36, C.wash || C.hair) : ''}
  ${label(0, y, s[0], { size: 15, family: 'Consolas, monospace', fill: hot ? C.accent : C.ink })}
  ${label(240, y, s[1], { size: 13, fill: C.body })}
  ${label(560, y, s[2], { size: 12, family: 'Consolas, monospace', fill: C.muted })}
  ${label(660, y, s[3] + ' 行', { size: 12, family: 'Consolas, monospace', fill: C.muted })}`
}).join('\n  ')
const fig1 = svg(700, 128 + 8 * 40 + 24, `
  ${label(0, 40, '8 个技能，各管一段', { size: 26, weight: 700 })}
  ${label(0, 64, 'skills/ · 合计约 9.2 万字符', { size: 13, family: 'Consolas, monospace', fill: C.muted })}
  ${rule(0, 88, 700)}
  ${label(0, 112, '技能', { size: 12, family: 'Consolas, monospace', fill: C.muted })}
  ${label(240, 112, '讲什么', { size: 12, family: 'Consolas, monospace', fill: C.muted })}
  ${label(560, 112, '字符', { size: 12, family: 'Consolas, monospace', fill: C.muted })}
  ${label(660, 112, '行数', { size: 12, family: 'Consolas, monospace', fill: C.muted })}
  ${rule(0, 120, 700)}
  ${rows}
`, '图一：8 个技能与体量')

/* 图二：SKILL.md 结构 */
const fig3 = svg(700, 336, `
  ${label(0, 40, '一份技能长什么样', { size: 26, weight: 700 })}
  ${label(0, 64, '以 gsap-core 为例', { size: 13, family: 'Consolas, monospace', fill: C.muted })}
  ${rule(0, 88, 700)}
  ${box(0, 104, 340, 96)}
  ${label(16, 128, '---', { size: 13, family: 'Consolas, monospace', fill: C.muted })}
  ${label(16, 152, 'name: gsap-core', { size: 13, family: 'Consolas, monospace', fill: C.body })}
  ${label(16, 176, 'description: 使用时机 + 推荐语', { size: 13, family: 'Consolas, monospace', fill: C.body })}
  ${label(16, 200, 'license: MIT', { size: 13, family: 'Consolas, monospace', fill: C.body })}
  ${box(380, 104, 320, 96)}
  ${label(396, 128, '正文', { size: 12, family: 'Consolas, monospace', fill: C.accent2 })}
  ${label(396, 152, '何时用 / 怎么写 / 别怎么写', { size: 14 })}
  ${label(396, 176, '代码片段 + 常见错误', { size: 14 })}
  ${rule(0, 232, 700)}
  ${label(0, 264, '根目录另有 llms.txt（3,111 字节）：告诉 agent 先读哪一份技能。', { size: 13, fill: C.body })}
  ${label(0, 296, 'frontmatter 三项：name / description / license。', { size: 13, fill: C.muted })}
`, '图二：SKILL.md 的构成')

/* 图三：三种入口 */
const entries = [
  ['npx skills（推荐）', ['npx skills add https://github.com/greensock/gsap-skills', '可加 --agent antigravity 指定目标']],
  ['插件市场', ['Claude Code：/plugin marketplace add greensock/gsap-skills', 'Cursor：Settings → Rules → Remote Rule']],
  ['复制目录', ['~/.claude/skills/ · ~/.cursor/skills/ · ~/.codex/skills/', '~/.config/opencode/skills/ · ~/.gemini/antigravity/skills/']],
]
let y = 120
const entryBlocks = entries.map(([name, lines]) => {
  const out = `${label(0, y, name, { size: 20, weight: 700 })}
  ${lines.map((l, i) => label(0, y + 26 + i * 24, l, { size: 13, family: 'Consolas, monospace', fill: C.body })).join('\n  ')}`
  y += 26 + lines.length * 24 + 28
  return out
}).join('\n  ')
const fig2 = svg(700, y + 16, `
  ${label(0, 40, '三种装法', { size: 26, weight: 700 })}
  ${label(0, 64, '同一个仓库，三种入口', { size: 13, family: 'Consolas, monospace', fill: C.muted })}
  ${rule(0, 88, 700)}
  ${entryBlocks}
`, '图三：三种入口')

writeFileSync(`${base}/cover.svg`, cover, 'utf8')
writeFileSync(`${base}/fig1.svg`, fig1, 'utf8')
writeFileSync(`${base}/fig2.svg`, fig2, 'utf8')
writeFileSync(`${base}/fig3.svg`, fig3, 'utf8')
console.log("figs ok")
