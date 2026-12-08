import { mkdirSync, writeFileSync, existsSync, cpSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const slug = args.find(a => !a.startsWith('--'))
const type = (args.find(a => a.startsWith('--type=')) || '--type=deep').split('=')[1]
const TPL = type === 'analysis' ? '_analysis-template' : '_template'
const theme = (args.find(a => a.startsWith('--theme=')) || '').split('=')[1] || ''
const font = (args.find(a => a.startsWith('--font=')) || '--font=default').split('=')[1] || 'default'
if (!['deep', 'analysis'].includes(type)) { console.error('--type 只能是 deep 或 analysis'); process.exit(1) }
if (!slug) { console.error('用法：node new.mjs <slug>   例：node new.mjs 2026-12-01-openai'); process.exit(1) }
const dir = join(ROOT, 'content', slug)
if (existsSync(dir)) { console.error(`已存在：content/${slug}`); process.exit(1) }

mkdirSync(join(dir, 'figs'), { recursive: true })
writeFileSync(join(dir, 'theme.txt'), (theme || 'su') + '\n', 'utf8')
writeFileSync(join(dir, 'font.txt'), font + '\n', 'utf8')
cpSync(join(ROOT, `content`, TPL, 'issue.md'), join(dir, 'issue.md'))
cpSync(join(ROOT, `content`, TPL, 'xhs.json'), join(dir, 'xhs.json'))
cpSync(join(ROOT, `content`, TPL, 'figs'), join(dir, 'figs'), { recursive: true })

console.log(`已创建 content/${slug}/
  issue.md    ← 改 frontmatter 和正文；插图放 figs/
  xhs.json    ← 改卡片文字（深度版 7 张 / 资讯版 5 张）
下一步：
  node build.mjs ${slug}      # 出公众号 HTML + 小红书卡页面（type=${type}）
  node render.mjs ${slug}     # 渲染 7 张 PNG
  node check.mjs ${slug}      # 体检`)
