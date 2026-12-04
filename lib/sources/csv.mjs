/**
 * 适配器 · CSV / TSV
 *
 * 适合 Excel 导出、手工整理的表。第一行是表头，
 * 列名默认按 title/url/source/date/score/tags/summary 认，
 * 对不上就用 --map 改名（同 json）。
 *
 * 分隔符自动判断（有 tab 用 tab，否则逗号）。
 */

import { readFileSync } from 'node:fs'

export const id = 'csv'
export const label = 'CSV / TSV'
export const hint = 'csv:./rows.csv [--map=title:标题,url:链接]'

const KNOWN = ['title', 'url', 'source', 'date', 'score', 'reason', 'tags', 'summary']

function parseMap(spec) {
  const m = {}
  for (const pair of String(spec || '').split(',')) {
    const i = pair.indexOf(':')
    if (i < 0) continue
    const to = pair.slice(0, i).trim()
    const from = pair.slice(i + 1).trim()
    if (KNOWN.includes(to) && from) m[to] = from
  }
  return m
}

export function parseDelimited(text, sep) {
  const rows = []
  let row = [], cell = '', quoted = false
  const src = String(text).replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++ }
        else quoted = false
      } else cell += c
    } else if (c === '"') {
      quoted = true
    } else if (c === sep) {
      row.push(cell); cell = ''
    } else if (c === '\n') {
      row.push(cell); rows.push(row); row = []; cell = ''
    } else if (c !== '\r') {
      cell += c
    }
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter(r => r.some(c => c.trim()))
}

export async function load(target, { map = '' } = {}) {
  if (!target) throw new Error('需要 CSV / TSV 文件路径')
  const path = target.replace(/^file:\/\//, '')
  const text = readFileSync(path, 'utf8')
  const sep = path.toLowerCase().endsWith('.tsv') || (text.includes('\t') && !text.split('\n')[0].includes(',')) ? '\t' : ','
  const rows = parseDelimited(text, sep)
  if (rows.length < 2) throw new Error('表里没有数据行（需要表头 + 至少一行）')

  const head = rows[0].map(h => h.trim())
  const m = parseMap(map)
  const idx = key => {
    const name = m[key] || key
    return head.findIndex(h => h.toLowerCase() === name.toLowerCase())
  }
  const cols = {}
  for (const k of KNOWN) cols[k] = idx(k)

  const titleCol = cols.title
  if (titleCol < 0) {
    throw new Error(`找不到标题列。现有列：${head.join(' / ')}。用 --map=title:<列名> 指定`)
  }

  const get = (cells, k) => (cols[k] >= 0 ? (cells[cols[k]] || '').trim() : '')

  return rows.slice(1).map(cells => ({
    title: get(cells, 'title'),
    url: get(cells, 'url'),
    source: get(cells, 'source'),
    date: get(cells, 'date'),
    score: get(cells, 'score'),
    reason: get(cells, 'reason'),
    tags: get(cells, 'tags'),
    summary: get(cells, 'summary'),
  }))
}
