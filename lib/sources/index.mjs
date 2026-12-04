/**
 * lib/sources/index.mjs · 素材来源适配器注册表
 *
 * 流水线上游不该跟某一个插件焊死。任何来源，只要能把内容归一成
 * util.mjs 里定义的条目形状，就能直接进 news.mjs 的筛选与出稿流程。
 *
 * 加一个新来源 = 在 lib/sources/ 放一个文件，导出 { id, label, load }，
 * 在下面 REGISTRY 里登记一行。别处不用改。
 */

import * as sqlite from './sqlite.mjs'
import * as rss from './rss.mjs'
import * as json from './json.mjs'
import * as markdown from './markdown.mjs'
import * as csv from './csv.mjs'
import { normalizeItem, dedupeAndSort } from './util.mjs'

const REGISTRY = new Map(
  [sqlite, rss, json, markdown, csv].map(a => [a.id, a])
)

/** 允许的简写，方便命令行敲：--from=md:… 而不是 markdown:… */
const ALIASES = { md: 'markdown' }

const resolveAdapter = id => REGISTRY.get(ALIASES[String(id).toLowerCase()] || String(id).toLowerCase())

export const adapterIds = () => [...REGISTRY.keys()]

export function describe() {
  return [...REGISTRY.values()].map(a => ({ id: a.id, label: a.label, hint: a.hint || '' }))
}

/**
 * 解析 --from 的值，返回 { adapter, target }。
 *
 *   ''                    → sqlite 默认库
 *   sqlite:/path/x.db     → 指定库
 *   rss:https://…/feed    → 远程 RSS / Atom（也接受本地 .xml/.rss）
 *   json:./items.json     → JSON 文件
 *   md:./notes.md         → Markdown 文件
 *   csv:./rows.csv        → CSV / TSV 文件
 *   https://…/feed        → 裸 URL，猜成 rss
 *   ./data/items.json     → 裸路径，按扩展名猜
 *
 * 盘符（C:\…）不会被误判成 scheme —— 要求 scheme 是已注册 id。
 */
export function parseFrom(raw = '') {
  const v = String(raw || '').trim()
  if (!v) return { adapter: REGISTRY.get('sqlite'), target: '' }

  const i = v.indexOf(':')
  if (i > 0) {
    const scheme = v.slice(0, i).toLowerCase()
    const hit = resolveAdapter(scheme)
    if (hit) {
      return { adapter: hit, target: v.slice(i + 1) }
    }
  }

  // 裸 URL → rss
  if (/^https?:\/\//i.test(v)) return { adapter: REGISTRY.get('rss'), target: v }

  // 裸路径 → 按扩展名猜
  const ext = (v.match(/\.([a-z0-9]+)(?:\?.*)?$/i) || [])[1]?.toLowerCase()
  const byExt = {
    json: 'json', md: 'markdown', markdown: 'markdown', csv: 'csv', tsv: 'csv',
    db: 'sqlite', sqlite: 'sqlite', xml: 'rss', rss: 'rss', atom: 'rss',
  }
  if (ext && byExt[ext]) return { adapter: REGISTRY.get(byExt[ext]), target: v }

  // 剩下的当 sqlite 路径（给了 .db 但扩展名被吃掉的情况）
  return { adapter: REGISTRY.get('sqlite'), target: v }
}

/** 统一入口：取数并归一化。适配器抛错就带着来源名往上抛。 */
export async function loadItems(from, opts = {}) {
  const { adapter, target } = parseFrom(from)
  if (!adapter) throw new Error(`不认识的来源：${from}`)
  let raw
  try {
    raw = await adapter.load(target, opts)
  } catch (e) {
    throw new Error(`来源 ${adapter.id} 读取失败：${e.message}`)
  }
  // 落盘来源常常只有文件名带日期（2026-11-27-rss-briefing.md）：
  // 条目本身没有日期字段时用它兜底，好过一律算成今天
  const fileDay = (String(target).match(/(\d{4}-\d{2}-\d{2})/) || [])[1] || ''
  const defaults = {
    date: fileDay,
    source: /^[a-z]+:\/\//i.test(target) || !target ? '' : target.split(/[\\/]/).pop(),
  }
  return dedupeAndSort(
    (raw || []).map(r => normalizeItem(r, defaults)).filter(Boolean)
  )
}
