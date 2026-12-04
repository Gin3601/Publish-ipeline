/**
 * news.mjs · 素材 → 一期的转换层
 *
 * 不绑定任何具体插件。素材来源由 --from 指定，经 lib/sources/ 里的适配器
 * 归一成同一种条目，再统一筛选、出稿。接新来源只要加一个适配器文件。
 *
 * 用法：
 *   node news.mjs sources                              列出可用来源适配器
 *   node news.mjs pick  [--from=…] [筛选参数]          看候选
 *   node news.mjs pack <slug> [--from=…] [筛选参数]    建一期骨架
 *
 * 来源（--from，省略 = dsh-rss-news-daily 默认库）：
 *   sqlite:/path/store.db      dsh-rss-news-daily 的库
 *   rss:https://…/feed.xml     RSS / Atom（远程或本地 .xml）
 *   json:./items.json          JSON（--map 改字段名）
 *   md:./notes.md              Markdown（链接清单或 ## 小节）
 *   csv:./rows.csv             CSV / TSV
 *   裸 URL 猜 rss，裸路径按扩展名猜。
 *
 * 筛选参数：
 *   --day=YYYY-MM-DD  只看某天          --days=N     最近 N 天（默认 2）
 *   --min=7           最低分（无打分来源无效）
 *   --tag=AI          标签包含          --limit=15   条数
 *   --title=…         指定标题          --force      覆盖已存在的期
 *   --map=title:name,url:link          字段映射（json / csv）
 */

import { mkdirSync, writeFileSync, existsSync, cpSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseFrom, loadItems, describe, adapterIds } from './lib/sources/index.mjs'
import { filterItems, tagTally } from './lib/sources/util.mjs'

const ROOT = dirname(fileURLToPath(import.meta.url))

/* ---------- 参数 ---------- */
const argv = process.argv.slice(2)
const cmd = argv[0]
const flag = (name, def = '') => {
  const hit = argv.find(a => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : def
}
const has = name => argv.includes(`--${name}`)

/* ---------- sources：列出适配器 ---------- */
if (cmd === 'sources') {
  console.log('可用来源（--from）：\n')
  for (const a of describe()) {
    console.log(`  ${a.id.padEnd(9)} ${a.label}`)
    if (a.hint) console.log(`  ${''.padEnd(9)} ${a.hint}`)
  }
  console.log(`\n省略 --from 时默认用 ${parseFrom('').adapter.id}（dsh-rss-news-daily 的库）。`)
  console.log('任何来源只要归一成 { title,url,source,date,score,reason,tags,summary } 就能接。')
  process.exit(0)
}

if (!['pick', 'pack'].includes(cmd)) {
  console.error(`用法：
  node news.mjs sources
  node news.mjs pick [--from=…] [--day=|--days=|--min=|--tag=|--limit=]
  node news.mjs pack <slug> [--from=…] [同样的筛选参数] [--force] [--title=]`)
  process.exit(1)
}

const slug = cmd === 'pack' ? argv.slice(1).find(a => !a.startsWith('--')) : null
if (cmd === 'pack' && !slug) {
  console.error('pack 需要 slug，例：node news.mjs pack 2026-12-04-ai-agents')
  process.exit(1)
}

const FROM = flag('from', '')
const dayFlag = flag('day', '')
const DAYS = Math.max(1, parseInt(flag('days', '2'), 10) || 2)
const MIN = parseFloat(flag('min', '7')) || 0
const TAG = flag('tag', '')
const LIMIT = Math.max(1, parseInt(flag('limit', '15'), 10) || 15)
const MAP = flag('map', '')

/* ---------- 取数 ---------- */
const { adapter, target } = parseFrom(FROM)
const label = FROM ? `${adapter.id}${target ? ':' + (target.length > 48 ? target.slice(0, 47) + '…' : target) : ''}` : '默认新闻库'

let pool
try {
  pool = await loadItems(FROM, { days: DAYS, min: MIN, map: MAP })
} catch (e) {
  console.error(`${e.message}
可用来源：${adapterIds().join(' / ')}（node news.mjs sources 看详情）`)
  process.exit(1)
}

const scored = pool.filter(i => i.score > 0).length
// 无打分来源上 --min 会把所有条目滤光，那不是用户的本意，直接当 0 并提示
const effMin = scored ? MIN : 0
const items = filterItems(pool, { day: dayFlag, days: DAYS, min: effMin, tag: TAG, limit: LIMIT })
const window = items[0]?.window || []

/** 窗口太长就别把 30 个日期全列出来 */
const winLabel = (win = window) => !win.length
  ? ''
  : win.length > 4
    ? `${win[win.length - 1]} ~ ${win[0]}`
    : win.slice().reverse().join(' ~ ')

if (!items.length) {
  console.error(`没有符合条件的条目。
  来源：${label}（读到 ${pool.length} 条，其中 ${scored} 条带分数）
  窗口：${dayFlag || winLabel() || '最近 ' + DAYS + ' 天'}，最低分 ${MIN}${TAG ? '，标签 ' + TAG : ''}
放宽：--days=7 或 --min=0 或 --limit=30。`)
  process.exit(1)
}

const tally = tagTally(items)
const sourceName = it => it.source || (() => {
  try { return new URL(it.url).hostname.replace(/^www\./, '') } catch { return '' }
})()

/* ---------- pick：只打印 ---------- */
if (cmd === 'pick') {
  if (!scored) console.log(`注意：这个来源没有打分（score 全为 0），--min 不起作用，排序按日期。\n`)
  console.log(`来源 ${label} · 窗口 ${winLabel()} · ${items.length}/${pool.length} 条\n`)
  console.log('  #  分  日            来源              标题')
  console.log('  ' + '-'.repeat(80))
  items.forEach((it, i) => {
    const src = sourceName(it).slice(0, 15).padEnd(15)
    const t = it.title.length > 40 ? it.title.slice(0, 39) + '…' : it.title
    console.log(`  ${String(i + 1).padStart(2)} ${String(it.score || '-').padStart(2)}  ${(it.date || '').padEnd(11)}  ${src}  ${t}`)
  })
  const top = tally.filter(([, c]) => c >= 2).slice(0, 8)
  if (top.length) console.log(`\n交叉标签：${top.map(([t, c]) => `${t}×${c}`).join('  ')}`)
  console.log(`\n出稿：node news.mjs pack <slug>${FROM ? ' --from=' + FROM : ''}${TAG ? ' --tag=' + TAG : ''}${dayFlag ? ' --day=' + dayFlag : ' --days=' + DAYS}`)
  // 这里不 process.exit()：远程来源的 fetch 连接还没释放，
  // 强杀进程会在 Windows 上触发 libuv assert，把退出码弄成崩溃值
}

/* ---------- pack：建一期 ---------- */
if (cmd === 'pack') {
const contentDir = join(ROOT, 'content', slug)
if (existsSync(contentDir) && !has('force')) {
  console.error(`已存在 content/${slug}（要覆盖加 --force）`)
  process.exit(1)
}
mkdirSync(join(contentDir, 'figs'), { recursive: true })

// 插图沿用模板，保证 check 的「插图 ≥ 1」能过
const tplFigs = join(ROOT, 'content', '_template', 'figs')
if (existsSync(tplFigs)) cpSync(tplFigs, join(contentDir, 'figs'), { recursive: true })

/** 优先在标点处收尾：硬截断容易切出「2.…」这种半截词 */
const clip = (s, n) => {
  const t = s.trim()
  if (t.length <= n) return t
  const head = t.slice(0, n)
  const m = /[：:，,；;。！？!?]/.exec(head)
  if (m && m.index >= 6) return head.slice(0, m.index).trim()
  const sp = head.lastIndexOf(' ')
  if (sp >= 6) return head.slice(0, sp).trim()
  return head.replace(/[：:，,、·\-—.\s]+$/, '')
}

const fallbackTitle = () => {
  const top = tally[0]
  const lead = clip(items[0].title, 24)
  return top && !lead.includes(top[0]) ? `${top[0]}：${lead}` : lead
}

const title = flag('title', '') || fallbackTitle()
const kicker = TAG || items[0].tags[0] || adapter.label.split(' ')[0]
const dates = window.slice().reverse() // 最早 → 最新
const latestDay = dates[dates.length - 1] || items[0].date
const stamp = latestDay.slice(0, 7).replace('-', '.')
const kw = [...new Set(items.slice(0, 3).map(it => it.tags[0]).filter(Boolean))].slice(0, 3)

/* issue.md：骨架，正文待人写 */
const issue = [
  '---',
  `title: ${title}`,
  `kicker: ${kicker} · 素材整理`,
  `lede: 待写：一句话说清这篇讲什么（素材见 news-material.md）。`,
  `meta: [${stamp}, 约 5 分钟, ${kw.join(' / ') || kicker}]`,
  'ctaLabel: 原文',
  `ctaUrl: ${items[0].url || 'https://example.com'}`,
  `colophonLeft: 素材 · ${latestDay}`,
  'colophonRight: 由素材整理',
  '---',
  '',
  '{{FIG cover | 题图：待补图注}}',
  '',
  '## 01 待写：开场',
  '',
  '待写：这一段立主线。素材包第 01–03 条可用。',
  '',
  '## 02 待写：中间',
  '',
  '待写：二到三个小节展开，每节 2–3 段，配 1 张插图。',
  '',
  '{{FIG fig1 | 图一：待补图注}}',
  '',
  '## 03 待写：收束',
  '',
  '待写：给出判断，别只列素材。',
  '',
].join('\n')

/* 素材包 */
const material = () => {
  const out = []
  out.push(`# 素材包 · ${winLabel() || latestDay}`)
  out.push('')
  out.push(`来源：${label}`)
  out.push(`筛选：${scored ? `最低分 ${MIN}` : '无打分来源'}${TAG ? ` · 标签含「${TAG}」` : ''} · 取 ${items.length} 条`)
  out.push('')
  out.push('> 这是原样素材，不是成稿。正文要重写，别把标题堆成排比句。')
  out.push('')
  if (!scored) {
    out.push('> 这个来源没有评分，排序只能按日期。要按重要性挑，得自己加分数（或用带打分的来源）。')
    out.push('')
  }
  items.forEach((it, i) => {
    out.push(`## ${String(i + 1).padStart(2, '0')} ${it.title}`)
    out.push('')
    const bits = []
    if (sourceName(it)) bits.push(`来源：${sourceName(it)}`)
    if (it.date) bits.push(it.date)
    if (it.score) bits.push(`${it.score} 分`)
    if (it.reason) bits.push(it.reason)
    if (bits.length) out.push('- ' + bits.join(' · '))
    if (it.tags.length) out.push(`- 标签：${it.tags.join(' / ')}`)
    out.push(`- 链接：${it.url || '（无）'}`)
    if (it.summary) { out.push(''); out.push(it.summary.slice(0, 400)) }
    out.push('')
  })
  const strong = tally.filter(([, c]) => c >= 2).slice(0, 12)
  if (strong.length) {
    out.push('## 交叉标签（≥2 条命中 = 可能是本期主线）')
    out.push('')
    out.push(strong.map(([t, c]) => `- ${t} ×${c}`).join('\n'))
    out.push('')
  }
  return out.join('\n')
}

writeFileSync(join(contentDir, 'issue.md'), issue, 'utf8')
writeFileSync(join(contentDir, 'news-material.md'), material(), 'utf8')

/* xhs.json：沿用模板结构，封面数字换成真实素材量 */
const tplXhs = join(ROOT, 'content', '_template', 'xhs.json')
if (existsSync(tplXhs)) {
  let xhs = readFileSync(tplXhs, 'utf8')
  try {
    const spec = JSON.parse(xhs)
    const cover = spec.cards.find(c => c.type === 'cover')
    const uniqSrc = new Set(items.map(sourceName).filter(Boolean)).size
    if (cover) {
      cover.kicker = `${kicker} · 素材整理`
      cover.meta = stamp
      cover.num = String(items.length)
      cover.matrix = { total: items.length, filled: items.filter(it => it.score >= 8).length }
      cover.matrixCap = scored
        ? `${items.length} 条素材；填色 ${items.filter(it => it.score >= 8).length} 条 = 高分`
        : `${items.length} 条素材；填色 = 高相关`
      cover.lead = '待写：一句话说明这篇在讲什么。'
      cover.strip = [
        [String(items.length), '条素材'],
        [String(uniqSrc || 1), '个来源'],
        [dates.length > 1 ? dates.length + ' 天' : latestDay.slice(5), '时间窗'],
      ]
    }
    xhs = JSON.stringify(spec, null, 2) + '\n'
  } catch (e) {
    console.warn(`  ! 模板 xhs.json 解析失败，原样复制：${e.message}`)
  }
  writeFileSync(join(contentDir, 'xhs.json'), xhs, 'utf8')
}

console.log(`已建 content/${slug}/   来源：${label}
  issue.md          ${items.length} 条素材的骨架（正文待写）
  xhs.json          7 张卡骨架（封面数字已填真实值）
  news-material.md  素材包：标题 / 来源 / 日期 / 分数 / 标签 / 链接 / 摘要
  figs/             沿用模板插图（cover.svg、fig1.svg）

下一步：
  node build.mjs ${slug}     # 出 HTML
  node render.mjs ${slug}    # 出 7 张 PNG
  node check.mjs ${slug}     # 体检`)
}
