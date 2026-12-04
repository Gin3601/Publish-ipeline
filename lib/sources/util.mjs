/**
 * lib/sources/util.mjs · 素材条目的归一化与筛选
 *
 * 纯函数，不碰 IO、不认识任何具体来源。适配器与注册表都从这里取，
 * 避免适配器 ↔ 注册表互相 import 造成的循环依赖。
 *
 * 标准条目形状：
 *   { title, url, source, date, score, reason, tags[], summary }
 */

/** 去 HTML 标签 / CDATA / 实体，压空白 */
export const clean = s => String(s ?? '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim()

/** 各种日期写法 → YYYY-MM-DD（按 +08:00 归日；解析不出返回 ''） */
export function toLocalDay(v) {
  if (!v) return ''
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v
  const t = Date.parse(v)
  if (Number.isNaN(t)) return ''
  return new Date(t + 8 * 3600e3).toISOString().slice(0, 10)
}

export const todayLocal = () => toLocalDay(new Date().toISOString())

/** URL 去重键：抹掉 utm/ref 这类跟踪参数与尾斜杠 */
export function urlKey(u) {
  if (!u) return ''
  try {
    const x = new URL(u)
    for (const k of [...x.searchParams.keys()]) {
      if (/^(utm_|ref$|spm$|from$|share)/i.test(k)) x.searchParams.delete(k)
    }
    return (x.origin + x.pathname.replace(/\/+$/, '') + (x.search ? '?' + x.searchParams : '')).toLowerCase()
  } catch {
    return String(u).trim().toLowerCase()
  }
}

/** 适配器返回的任意对象 → 标准条目；不合格（没标题）返回 null */
export function normalizeItem(raw, defaults = {}) {
  if (!raw || typeof raw !== 'object') return null
  const title = clean(raw.title ?? raw.name ?? '')
  if (!title) return null
  const url = String(raw.url ?? raw.link ?? '').trim()
  const score = Number(raw.score)
  return {
    title,
    url,
    source: clean(raw.source ?? defaults.source ?? ''),
    date: toLocalDay(raw.date ?? raw.publishedAt ?? raw.pubDate ?? '') || defaults.date || todayLocal(),
    score: Number.isFinite(score) ? Math.max(0, Math.min(10, score)) : 0,
    reason: clean(raw.reason ?? ''),
    tags: (Array.isArray(raw.tags) ? raw.tags : String(raw.tags ?? '').split(/[,/#]/))
      .map(t => clean(t)).filter(Boolean).slice(0, 8),
    summary: clean(raw.summary ?? raw.description ?? raw.content ?? '').slice(0, 600),
  }
}

/** 去重（url 优先，其次标题）+ 排序（分高的在前，同分按日期新） */
export function dedupeAndSort(items) {
  const seen = new Set()
  const out = []
  for (const it of items) {
    const k = urlKey(it.url) || 't:' + it.title.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(it)
  }
  return out.sort((a, b) =>
    (b.score - a.score) || String(b.date).localeCompare(String(a.date)))
}

/**
 * 通用筛选。所有来源共用同一口径，适配器不再各自实现。
 * min 对无打分来源（score 恒 0）等于不过滤——调用方要提示用户。
 */
export function filterItems(items, { day = '', days = 2, min = 0, tag = '', limit = 15 } = {}) {
  const window = day
    ? [day]
    : Array.from({ length: Math.max(1, days) }, (_, i) =>
        toLocalDay(new Date(Date.now() - i * 86400e3).toISOString()))
  const t = String(tag).toLowerCase()
  return items
    .filter(it => window.includes(it.date))
    .filter(it => (it.score || 0) >= min)
    .filter(it => !t || it.tags.some(x => x.toLowerCase().includes(t)))
    .filter((it, i, arr) => arr.findIndex(x => x.title === it.title) === i)
    .slice(0, Math.max(1, limit))
    .map(it => ({ ...it, window })) // window 透传给调用方做展示
}

/** 标签计数：同一标签命中 ≥2 条时，多半是当天的主线 */
export function tagTally(items) {
  const m = new Map()
  for (const it of items) for (const t of it.tags) m.set(t, (m.get(t) || 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}
