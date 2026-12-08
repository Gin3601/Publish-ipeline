// 字体：只改 CSS 变量，不动版式。build 时把变量覆盖拼到样式表末尾。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const DIR = join(import.meta.dirname || '', '..', 'templates', 'fonts')
const INDEX = join(DIR, 'index.json')
const SAFE_BODY = '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif'
const DEFAULT_FONT = 'default'

function readIndex() {
  if (!existsSync(INDEX)) return []
  return JSON.parse(readFileSync(INDEX, 'utf8').replace(/^\uFEFF/, ''))
}

function shape(font) {
  return {
    id: font.id,
    name: font.name,
    desc: font.desc || '',
    art: Boolean(font.art),
    title: font.title || font.body || SAFE_BODY,
    body: font.body || font.title || SAFE_BODY,
  }
}

export function listFonts() {
  return readIndex().map(shape)
}

export function loadFont(id = DEFAULT_FONT) {
  const all = readIndex()
  const hit = all.find(item => item.id === id) || all.find(item => item.id === DEFAULT_FONT)
  return shape(hit || { id: DEFAULT_FONT, name: '系统黑体', title: SAFE_BODY, body: SAFE_BODY })
}

/** 这一期用的字体：content/<slug>/font.txt → 回退 default */
export function fontOf(contentDir) {
  const p = join(contentDir, 'font.txt')
  if (!existsSync(p)) return loadFont(DEFAULT_FONT)
  const id = readFileSync(p, 'utf8').replace(/^\uFEFF/, '').trim()
  return loadFont(id || DEFAULT_FONT)
}

export function fontCss(font) {
  const f = shape(font || {})
  const tag = f.art ? ' · 艺术字' : ''
  return '/* font: ' + f.id + ' · ' + f.name + tag + ' */\n' +
    ':root{\n  --font-title: ' + f.title + ';\n  --font-body: ' + f.body + ';\n}\n'
}
