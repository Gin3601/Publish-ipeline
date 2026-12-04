import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const ROOT = dirname(fileURLToPath(import.meta.url))
let bad = 0
const line = (ok, label, hint = '') => {
  if (!ok) bad++
  console.log(`  ${ok ? '✓' : '✗'} ${label}${!ok && hint ? '  → ' + hint : ''}`)
}

console.log('环境自检\n')

/* 1. Node */
const major = Number(process.versions.node.split('.')[0])
line(major >= 18, `Node.js ${process.versions.node}（需要 ≥18）`, '去 nodejs.org 装 LTS 版')

/* 2. Chrome */
const candidates = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].filter(Boolean)
const chrome = candidates.find(p => existsSync(p))
line(!!chrome, `浏览器：${chrome || '没找到'}`, '装 Chrome，或设环境变量 CHROME 指向可执行文件')

/* 3. 模板与脚本 */
const need = ['build.mjs', 'render.mjs', 'check.mjs', 'new.mjs', 'templates/wechat.css', 'templates/xhs.css']
const missing = need.filter(f => !existsSync(join(ROOT, f)))
line(missing.length === 0, `模板与脚本齐全（${need.length} 个）`, `缺少：${missing.join(', ')}`)

/* 4. 内容与产物 */
const contentDir = join(ROOT, 'content')
const issues = existsSync(contentDir) ? readdirSync(contentDir).filter(d => !d.startsWith('_')) : []
line(issues.length > 0, `已有 ${issues.length} 期内容：${issues.join(', ') || '（无）'}`, 'node new.mjs <slug> 建一期')

const outIssues = existsSync(join(ROOT, 'out')) ? readdirSync(join(ROOT, 'out')) : []
line(outIssues.length > 0, `已渲染 ${outIssues.length} 期产物`, 'node build.mjs <slug> && node render.mjs <slug>')

/* 5. 字体（只提示，不阻塞） */
const fontDirs = ['C:/Windows/Fonts', '/System/Library/Fonts', '/usr/share/fonts']
const fontHit = fontDirs.some(d => existsSync(d))
console.log(`  ${fontHit ? '·' : '!'} 系统字体目录：${fontDirs.filter(existsSync).join(' / ') || '未找到'}`)
console.log('    Windows 用微软雅黑、macOS 用苹方；卡片标题字体走 Google Fonts，首次渲染需联网，离线会回退系统字体。')

/* 6. 可选能力 */
const py = process.env.PYTHON || 'python'
let pyOk = false
try { execFileSync(py, ['-c', 'import docx'], { stdio: 'ignore' }); pyOk = true } catch {}
console.log(`  ${pyOk ? '·' : '·'} python-docx：${pyOk ? '可用（能生成 docx 附件）' : '未装（只影响附件，不影响出稿）'}`)

const dshSkills = join(process.env.USERPROFILE || process.env.HOME || '', '.dsh', 'skills')
console.log(`  · DSH 技能目录：${existsSync(dshSkills) ? '在 ' + dshSkills : '未发现（流水线不依赖它）'}`)

/* 7. 样例产物健全性 */
const sample = join(ROOT, 'out', 'anthropic-skills', 'xhs')
if (existsSync(sample)) {
  const pngs = readdirSync(sample).filter(f => f.endsWith('.png'))
  line(pngs.length === 7, `样例 7 张卡：${pngs.length} 张`, '重跑 node render.mjs anthropic-skills')
}

console.log(bad ? `\n${bad} 项需要处理` : '\n环境就绪，可以直接 node build.mjs 出稿')
process.exit(bad ? 1 : 0)
