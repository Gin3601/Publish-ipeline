import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { decodePng } from './lib/png.mjs'
import { auditSvg } from './lib/figs.mjs'

const ROOT = dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
const slug = argv.find(a => !a.startsWith('--'))
const target = (argv.find(a => a.startsWith('--target=')) || '--target=both').split('=')[1]
if (!slug) { console.error('用法：node check.mjs <slug> [--target=both|wechat|xhs]'); process.exit(1) }
const outDir = join(ROOT, 'out', slug)
let fail = 0
const ok = (c, msg) => { if (!c) { fail++; console.log(`  ✗ ${msg}`) } else console.log(`  ✓ ${msg}`) }

/* ---------- 公众号 ---------- */
const wp = join(outDir, 'wechat.html')
if (target === 'both' || target === 'wechat') {
  if (!existsSync(wp)) { console.log(`  ✗ 没有 wechat.html，先跑 node build.mjs ${slug} --target=wechat`); process.exit(1) }
  const html = readFileSync(wp, 'utf8')
  console.log('公众号：')
  ok(!html.includes('{{'), '没有未替换的占位符')
  ok(/<h1>[^<]+<\/h1>/.test(html), '有 H1 标题')
  ok((html.match(/<figure>/g) || []).length >= 1, `正文含 ${(html.match(/<figure>/g) || []).length} 张插图`)
  ok(!/src="https?:\/\//.test(html), '无外链图片（可离线打开）')
  const svgText = (html.match(/<svg[\s\S]*?<\/svg>/g) || []).join('').replace(/url\(#[^)]*\)/g, '')
  const hard = [...new Set(svgText.match(/#[0-9a-fA-F]{3,6}/g) || [])]
  ok(hard.length === 0, hard.length ? `插图有硬编码色值：${hard.join(' ')}` : '插图取色跟随主题')
  const h2 = (html.match(/<h2>/g) || []).length
  ok(h2 >= 3, `${h2} 个小节`)
}

/* ---------- 插图 SVG：静态审越界（不需要 Chrome） ---------- */
const figsDir = join(ROOT, 'content', slug, 'figs')
if (existsSync(figsDir)) {
  const figs = readdirSync(figsDir).filter(f => f.endsWith('.svg')).sort()
  if (figs.length) {
    console.log('插图：')
    for (const f of figs) {
      const bad = auditSvg(readFileSync(join(figsDir, f), 'utf8'))
      ok(bad.length === 0, `${f} 文字/图元未出画布${bad.length ? '：' + bad.slice(0, 3).join('；') : ''}`)
    }
  }
}

/* ---------- 小红书 ---------- */
const dir = join(outDir, 'xhs')
const firstTops = []   /* 各卡第一块内容的墨迹顶边，用来查「翻页时标题上下跳」 */
if (existsSync(dir)) {
  console.log('小红书：')
  const files = readdirSync(dir).filter(f => f.endsWith('.png')).sort()
  ok(files.length > 0, `${files.length} 张卡`)
  for (const f of files) {
    const { width, height, data } = decodePng(join(dir, f))
    const at = (x, y) => { const i = (y * width + x) * 4; return [data[i], data[i + 1], data[i + 2]] }
    const bg = at(2, 2)
    const ink = (x, y) => { const [r, g, b] = at(x, y); return Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]) > 26 }
    ok(width === 1080 && height === 1440, `${f} 尺寸 1080×1440`)

    let minX = width, maxX = -1, minY = height, maxY = -1
    for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) if (ink(x, y)) {
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y
    }
    ok(minX >= 60 && maxX <= 1020 && minY >= 60 && maxY <= 1380, `${f} 内容在安全区内（${minX}..${maxX} / ${minY}..${maxY}）`)

    let run = 0, maxRun = 0
    for (let y = 96; y < 1344; y++) {
      let has = false
      for (let x = 80; x < 1000; x += 2) if (ink(x, y)) { has = true; break }
      if (!has) { run++; if (run > maxRun) maxRun = run } else run = 0
    }
    ok(maxRun <= 216, `${f} 最大空白 ${maxRun}px（≤216）`)

    /* ---- 左基线：正文/标题/大数字的视觉左缘要落在同一条 80px 列上 ---- */
    const bands = []
    let cur = null
    for (let y = 0; y < height; y++) {
      let l = -1, r = -1
      for (let x = 0; x < width; x++) if (ink(x, y)) { if (l < 0) l = x; r = x }
      if (l >= 0) {
        if (!cur) cur = { y0: y, y1: y, l, r }
        else { cur.y1 = y; cur.l = Math.min(cur.l, l); cur.r = Math.max(cur.r, r) }
      } else if (cur) { bands.push(cur); cur = null }
    }
    if (cur) bands.push(cur)
    /* 文本带：排除整宽底板（.x-code / .x-accentbar）和细线 */
    const text = bands.filter(b => b.y1 - b.y0 >= 8 && b.y1 - b.y0 <= 200 && b.r - b.l < 900)
    const lefts = text.filter(b => b.l < 200).map(b => b.l)
    const off = lefts.filter(l => l < 74 || l > 88)
    ok(off.length === 0, `${f} 左基线 80（越界 ${off.length} 处${off.length ? '：' + off.join(',') : ''}）`)
    const first = text.find(b => b.y0 > 140)
    if (first && files.indexOf(f) > 0) firstTops.push({ f, y: first.y0 })  /* 封面不参与：它本来就该不一样 */
  }
  if (firstTops.length) {
    const ys = firstTops.map(x => x.y)
    const spread = Math.max(...ys) - Math.min(...ys)
    ok(spread <= 8, `首块内容起点一致（${Math.min(...ys)}..${Math.max(...ys)}，极差 ${spread}px ≤8）`)
  }
}

console.log(fail ? `\n${fail} 项未通过` : '\n全部通过')
process.exit(fail ? 1 : 0)
