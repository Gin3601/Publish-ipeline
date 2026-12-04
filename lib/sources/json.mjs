/**
 * 适配器 · JSON
 *
 * 任何能导成 JSON 的工具都能接：自己的脚本、别的插件、手工整理的表。
 * 接受顶层数组，或 { items|data|list|entries|rows: [...] }。
 *
 * 字段名不一致时用 --map 指定：
 *   --map=title:name,url:link,date:publishedAt,tags:categories
 * 左边是流水线认的名字，右边是文件里的名字。支持 a.b 取嵌套。
 */

import { readFileSync } from 'node:fs'

export const id = 'json'
export const label = 'JSON 文件'
export const hint = 'json:./items.json [--map=title:name,url:link]'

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

function field(obj, key, map) {
  const path = map[key] || key
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj)
}

export async function load(target, { map = '' } = {}) {
  if (!target) throw new Error('需要 JSON 文件路径')
  const path = target.replace(/^file:\/\//, '')
  let raw
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    throw new Error(`读不了 ${path}：${e.message}`)
  }

  const arr = Array.isArray(raw)
    ? raw
    : raw?.items || raw?.data || raw?.list || raw?.entries || raw?.rows || null

  if (!Array.isArray(arr)) {
    throw new Error('JSON 顶层既不是数组，也没有 items / data / list / entries / rows 字段')
  }

  const m = parseMap(map)
  return arr.map(o => ({
    title: field(o, 'title', m),
    url: field(o, 'url', m),
    source: field(o, 'source', m),
    date: field(o, 'date', m),
    score: field(o, 'score', m),
    reason: field(o, 'reason', m),
    tags: field(o, 'tags', m),
    summary: field(o, 'summary', m),
  }))
}
