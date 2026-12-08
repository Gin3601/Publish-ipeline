import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseIssue, renderBody, renderWechat } from './lib/wechat.mjs'
import { renderXhs, renderCapture, cardIds, readJson } from './lib/xhs.mjs'
import { themeOf, themeCss } from './lib/theme.mjs'
import { fontOf, fontCss } from './lib/fonts.mjs'

const ROOT = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const slug = args.find(a => !a.startsWith('--'))
const target = (args.find(a => a.startsWith('--target=')) || '--target=both').split('=')[1]
if (!slug) {
  console.error('用法：node build.mjs <slug> [--target=both|wechat|xhs]')
  process.exit(1)
}
if (!['both', 'wechat', 'xhs'].includes(target)) {
  console.error('--target 只能是 both / wechat / xhs')
  process.exit(1)
}
const wantWechat = target === 'both' || target === 'wechat'
const exportFigs = args.includes('--export-figs')
const wantXhs = target === 'both' || target === 'xhs'

const contentDir = join(ROOT, 'content', slug)
const outDir = join(ROOT, 'out', slug)
if (!existsSync(contentDir)) {
  console.error(`没有这一期：content/${slug}`)
  process.exit(1)
}
mkdirSync(outDir, { recursive: true })

/* ---------- 公众号 ---------- */
if (wantWechat) {
  const issuePath = join(contentDir, 'issue.md')
  if (!existsSync(issuePath)) throw new Error(`缺少 ${issuePath}`)
  const { meta, body } = parseIssue(readFileSync(issuePath, 'utf8'))
  const bodyHTML = renderBody(body, { figsDir: join(contentDir, 'figs') })
  const theme = themeOf(contentDir)
  const font = fontOf(contentDir)
  const css = readFileSync(join(ROOT, 'templates', 'wechat.css'), 'utf8').replace(/^\uFEFF/, '') + themeCss(theme, 'wechat') + fontCss(font)

  let attached = null
  const docxPath = join(contentDir, 'attach.docx')
  if (existsSync(docxPath)) {
    attached = { name: meta.attachName || '附件.docx', b64: readFileSync(docxPath).toString('base64'), note: meta.attachNote || '' }
  }

  const wechatHTML = renderWechat({ meta, body: bodyHTML, css, attached })
  writeFileSync(join(outDir, 'wechat.html'), wechatHTML)
  console.log(`公众号  out/${slug}/wechat.html  ${(Buffer.byteLength(wechatHTML) / 1024).toFixed(1)}KB  段落 ${bodyHTML.split('<p>').length - 1}`)
}

/* ---------- 插图导出（--export-figs）：按当前主题渲染成 2x PNG ---------- */
if (exportFigs && wantWechat) {
  const figsSrc = join(contentDir, 'figs')
  const figsOut = join(outDir, 'figs')
  if (existsSync(figsSrc)) {
    mkdirSync(figsOut, { recursive: true })
    const cssVars = readFileSync(join(ROOT, 'templates', 'wechat.css'), 'utf8').replace(/^\uFEFF/, '')
    const themeCssText = themeCss(themeOf(contentDir), 'wechat') + fontCss(fontOf(contentDir))
    const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    let n = 0
    for (const file of readdirSync(figsSrc).filter(f => f.endsWith('.svg'))) {
      const raw = readFileSync(join(figsSrc, file), 'utf8')
      const vb = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(raw)
      const w = vb ? Math.round(+vb[1]) : 700
      const h = vb ? Math.round(+vb[2]) : 200
      const html = `<!doctype html><meta charset="utf-8"><style>
${cssVars.replace(/^\/\*[\s\S]*?\*\//, '')}
${themeCssText}
body{margin:0;background:var(--paper)}
svg{display:block;width:${w}px;height:auto}
</style>${raw}`
      const tmp = join(figsOut, `.tmp-${file}.html`)
      writeFileSync(tmp, html, 'utf8')
      const out = join(figsOut, file.replace(/\.svg$/, '@2x.png'))
      try {
        execFileSync(CHROME, [
          '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
          '--allow-file-access-from-files', '--force-device-scale-factor=2',
          `--window-size=${w},${h}`, '--virtual-time-budget=2000',
          `--screenshot=${out}`, 'file:///' + tmp.replace(/\\/g, '/'),
        ], { stdio: 'ignore' })
      } catch {
        console.log(`  跳过（Chrome 不可用）：${file}，可设 CHROME 环境变量`)
        rmSync(tmp, { force: true })
        continue
      }
      rmSync(tmp, { force: true })
      n++
      console.log(`  插图 ${file} → ${file.replace(/\.svg$/, '@2x.png')}  ${w * 2}×${h * 2}`)
    }
    console.log(`插图导出 ${n} 张 → out/${slug}/figs/`)
  }
}

/* ---------- 小红书 ---------- */
if (wantXhs) {
  const xhsPath = join(contentDir, 'xhs.json')
  if (existsSync(xhsPath)) {
    const spec = readJson(xhsPath)
    const xhsCss = readFileSync(join(ROOT, 'templates', 'xhs.css'), 'utf8').replace(/^\uFEFF/, '') + themeCss(themeOf(contentDir), 'xhs') + fontCss(fontOf(contentDir))
    writeFileSync(join(outDir, 'xhs.html'), renderXhs(spec, xhsCss))
    writeFileSync(join(outDir, 'xhs-capture.html'), renderCapture(spec, xhsCss))
    writeFileSync(join(outDir, 'xhs-ids.txt'), cardIds(spec).join(','))
    console.log(`小红书  out/${slug}/xhs.html  ${spec.cards.length} 张卡（${cardIds(spec).join(' / ')}）`)
  } else {
    console.log(`小红书  跳过：content/${slug}/xhs.json 不存在`)
  }
}
