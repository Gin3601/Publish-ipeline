/**
 * 适配器 · dsh-rss-news-daily 的 SQLite 库
 *
 * 这是最"富"的来源：条目自带 LLM 分数、打分理由、标签，
 * 所以能直接支持 --min / --tag 这类筛选。
 *
 * target 为空 → ~/.dsh/data/rss-news-daily/store.db
 */

import { DatabaseSync } from 'node:sqlite'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { toLocalDay } from './util.mjs'

export const id = 'sqlite'
export const label = 'dsh-rss-news-daily · store.db'
export const hint = 'sqlite:/path/store.db；省略路径则读默认库'

export const defaultDb = () => join(homedir(), '.dsh', 'data', 'rss-news-daily', 'store.db')

export async function load(target, { days = 2, min = 0 } = {}) {
  const db = target || defaultDb()
  if (!existsSync(db)) {
    throw new Error(`找不到新闻库 ${db}。换来源（--from=json:… / rss:… / md:…），或用 --from=sqlite:<path> 指定`)
  }

  // publishedAt 存的是 UTC，按本地日归需要多留一天余量；精确窗口交给 filterItems
  const fromIso = new Date(Date.now() - (days + 1) * 86400e3).toISOString()

  const conn = new DatabaseSync(db, { readOnly: true })
  try {
    const has = conn.prepare(
      "select count(*) as c from sqlite_master where type='table' and name='items'"
    ).get()
    if (!has.c) throw new Error(`${db} 里没有 items 表，不像 dsh-rss-news-daily 的库`)

    const rows = conn.prepare(`
      select title, aiTitle, link, sourceId, publishedAt, llmScore, score, llmReason, tags, summary, aiSummary
      from items
      where state_hidden = 0
        and coalesce(dupOf, '') = ''
        and publishedAt >= ?
        and coalesce(llmScore, score, 0) >= ?
      order by coalesce(llmScore, score, 0) desc, publishedAt desc
      limit 500
    `).all(fromIso, min)

    return rows.map(r => ({
      title: r.aiTitle || r.title,
      url: r.link || '',
      source: hostOf(r.sourceId),
      date: toLocalDay(r.publishedAt),
      score: r.llmScore ?? r.score ?? 0,
      reason: r.llmReason || '',
      tags: (() => { try { return JSON.parse(r.tags || '[]') } catch { return [] } })(),
      summary: r.aiSummary || r.summary || '',
    }))
  } finally {
    conn.close()
  }
}

/** sourceId 常常是 feed URL，取域名当显示名 */
function hostOf(v) {
  try { return new URL(v).hostname.replace(/^www\./, '') } catch { return String(v || '') }
}
