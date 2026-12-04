/**
 * 适配器 · RSS / Atom
 *
 * 不依赖任何 npm 包：按 <item>/<entry> 切块再逐字段取，够用且可控。
 * 远程走 fetch，本地支持 .xml / .rss / .atom 文件。
 *
 * RSS 没有打分，score 恒 0 —— 用 --min 筛它没有意义，
 * 排序会退化成按日期。想要评分，先在别处打，再用 json 喂进来。
 */

import { readFileSync } from 'node:fs'

export const id = 'rss'
export const label = 'RSS / Atom'
export const hint = 'rss:https://…/feed.xml（也接受本地 .xml/.rss/.atom）'

async function readSource(target) {
  if (/^https?:\/\//i.test(target)) {
    // 用显式 timer 而不是 AbortSignal.timeout：后者没法 clear，
    // 脚本 process.exit 时会留着 pending 句柄（Windows 上会触发 libuv assert）
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), 15000)
    try {
      const res = await fetch(target, {
        headers: { 'user-agent': 'publish-pipeline/1.0 (+rss)', accept: 'application/rss+xml, application/xml, text/xml, */*' },
        redirect: 'follow',
        signal: ac.signal,
      })
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`)
      return await res.text()
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('请求超时（15s）')
      throw e
    } finally {
      clearTimeout(timer)
    }
  }
  return readFileSync(target.replace(/^file:\/\//, ''), 'utf8')
}

/** 取第一个 <tag> 的内容（含 CDATA） */
function pick(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i')
  const m = re.exec(block)
  return m ? m[1] : ''
}

/** 自闭合标签的属性，如 <link rel="alternate" href="…"/> */
function attrs(block, tag) {
  const out = []
  const re = new RegExp(`<${tag}(\\s[^>]*?)\\/?>`, 'gi')
  let m
  while ((m = re.exec(block))) {
    const a = {}
    const ar = /([\w:-]+)\s*=\s*["']([^"']*)["']/g
    let x
    while ((x = ar.exec(m[1]))) a[x[1].toLowerCase()] = x[2]
    out.push(a)
  }
  return out
}

function linkOf(block) {
  // RSS: <link>https://…</link>；Atom: <link rel="alternate" href="…"/>
  const plain = pick(block, 'link').trim()
  if (plain && !plain.startsWith('<')) return plain
  const all = attrs(block, 'link')
  const alt = all.find(a => a.rel === 'alternate' && a.href)
  return alt?.href || all.find(a => a.href)?.href || ''
}

function tagsOf(block) {
  const out = []
  // Atom: <category term="x"/>；RSS: <category>x</category>
  for (const a of attrs(block, 'category')) if (a.term) out.push(a.term)
  const re = /<category(?:\s[^>]*)?>([\s\S]*?)<\/category>/gi
  let m
  while ((m = re.exec(block))) if (m[1].trim()) out.push(m[1])
  return out
}

export function parseFeed(xml, { now = new Date() } = {}) {
  const isAtom = /<feed[\s>]/i.test(xml)
  const blocks = isAtom
    ? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || []
    : xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || []

  const channelTitle = pick(xml.replace(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi, ''), 'title')

  return blocks.map(b => ({
    title: pick(b, 'title'),
    url: linkOf(b),
    source: channelTitle,
    date: pick(b, 'pubDate') || pick(b, 'published') || pick(b, 'updated') || pick(b, 'dc:date'),
    score: 0,
    reason: '',
    tags: tagsOf(b),
    summary: pick(b, 'description') || pick(b, 'summary') || pick(b, 'content:encoded') || pick(b, 'content'),
  }))
}

export async function load(target) {
  if (!target) throw new Error('需要 feed 地址或文件路径')
  const xml = await readSource(target)
  const items = parseFeed(xml)
  if (!items.length) throw new Error('没解析出条目（可能不是 RSS/Atom，或 feed 为空）')
  return items
}
