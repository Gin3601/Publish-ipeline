// Host 半边的 HTTP 入口：左侧栏面板页面 + 三类操作，前缀挂在 /publish-pipeline。
// 面板（lib/panel.html）自己 fetch 这里的 /api/*，与 agent 用 CLI 跑同一套脚本。
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, createReadStream, mkdtempSync, mkdirSync, openSync, closeSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const PLUGIN_ROOT = fileURLToPath(new URL('..', import.meta.url))
/* 插件自带一份脚本方便独立安装，但「正在写的内容」通常在旁边的 publish-pipeline 仓库。
   不设 PUBLISH_PIPELINE_ROOT 时优先用同级仓库，那里才有 content/ 下的期次；
   同级没有才退回插件自带的空目录。 */
const SIBLING_ROOT = join(PLUGIN_ROOT, '..', 'publish-pipeline')
const PIPELINE_ROOT = process.env.PUBLISH_PIPELINE_ROOT
  || (existsSync(join(SIBLING_ROOT, 'build.mjs')) ? SIBLING_ROOT : PLUGIN_ROOT)
const CONTENT = join(PIPELINE_ROOT, 'content')
const OUT = join(PIPELINE_ROOT, 'out')
const PANEL_FILE = join(PLUGIN_ROOT, 'lib', 'panel.html')
const THEMES = join(PIPELINE_ROOT, 'templates', 'themes')
const FONTS = join(PIPELINE_ROOT, 'templates', 'fonts')
const SLUG_RE = /^[0-9A-Za-z\u4e00-\u9fa5][0-9A-Za-z\u4e00-\u9fa5._-]{0,79}$/

export function isSlug(v) {
  return typeof v === 'string' && SLUG_RE.test(v) && !v.includes('..')
}

function send(res, status, body, type) {
  res.writeHead(status, { 'content-type': type || 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(body)
}
const json = (res, status, obj) => send(res, status, JSON.stringify(obj))

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', c => {
      size += c.length
      if (size > 64 * 1024) { reject(new Error('请求体过大')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => {
      if (!chunks.length) return resolve({})
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))) } catch { reject(new Error('请求体不是 JSON')) }
    })
    req.on('error', reject)
  })
}

function titleOf(slug) {
  const file = join(CONTENT, slug, 'issue.md')
  if (!existsSync(file)) return ''
  const m = readFileSync(file, 'utf8').replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!m) return ''
  const t = (m[1].match(/^title:\s*(.+)$/m) || [])[1]
  return t ? t.trim().replace(/^(["'])(.*)\1$/, '$2') : ''
}

function cardsOf(slug) {
  const dir = join(OUT, slug, 'xhs')
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(f => f.endsWith('.png')).sort()
}

/* ---------- 主题：读/写 content/<slug>/theme.txt，列 templates/themes ---------- */
function themeIdOf(slug) {
  const file = join(CONTENT, slug, 'theme.txt')
  if (!existsSync(file)) return 'su'
  return readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim() || 'su'
}

function listThemes() {
  const index = join(THEMES, 'index.json')
  if (!existsSync(index)) return []
  let entries
  try { entries = JSON.parse(readFileSync(index, 'utf8').replace(/^\uFEFF/, '')) } catch { return [] }
  return entries.map(entry => {
    let vars = {}
    try {
      const theme = JSON.parse(readFileSync(join(THEMES, entry.id + '.json'), 'utf8').replace(/^\uFEFF/, ''))
      vars = theme.wechat || {}
    } catch { /* 主题文件缺失：退回中性色 */ }
    return {
      id: entry.id,
      name: entry.name,
      desc: entry.desc || '',
      accent: vars['--accent'] || '#8a8178',
      accent2: vars['--accent-2'] || vars['--accent'] || '#8a8178',
    }
  })
}

function setTheme(slug, id) {
  if (!listThemes().some(t => t.id === id)) return false
  writeFileSync(join(CONTENT, slug, 'theme.txt'), id + '\n', 'utf8')
  return true
}

/* ---------- 字体：读/写 content/<slug>/font.txt，列 templates/fonts ---------- */
function listFonts() {
  const index = join(FONTS, 'index.json')
  if (!existsSync(index)) return []
  let entries
  try { entries = JSON.parse(readFileSync(index, 'utf8').replace(/^\uFEFF/, '')) } catch { return [] }
  return entries.map(font => ({
    id: font.id,
    name: font.name,
    desc: font.desc || '',
    art: Boolean(font.art),
    title: font.title || font.body || 'inherit',
  }))
}

function fontIdOf(slug) {
  const file = join(CONTENT, slug, 'font.txt')
  if (!existsSync(file)) return 'default'
  return readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim() || 'default'
}

function setFont(slug, id) {
  if (!listFonts().some(font => font.id === id)) return false
  writeFileSync(join(CONTENT, slug, 'font.txt'), id + '\n', 'utf8')
  return true
}

/* ---------- 正文：issue.md 的读 / 写（面板里的逐段编辑） ---------- */
const FIELD_KEY_RE = /^[\w\u4e00-\u9fa5-]+$/
const MAX_BLOCK_CHARS = 20000
const MAX_BLOCKS = 200
const MAX_TOTAL_CHARS = 200000

function kindOf(text) {
  const head = text.trimStart()
  if (head.startsWith('## ')) return 'heading'
  if (head.startsWith('{{FIG')) return 'fig'
  if (head.startsWith(':::note')) return 'note'
  if (head.startsWith(':::big')) return 'big'
  if (head.startsWith('```')) return 'code'
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  if (lines.length && lines.every(l => /^[-*]\s+/.test(l))) return 'list'
  return 'para'
}

/** 正文按空行切块；代码围栏里的空行不算分隔。粒度与 lib/wechat.mjs 一致。 */
function splitBlocks(body) {
  const blocks = []
  let bucket = []
  let fenced = false
  const flush = () => {
    const text = bucket.join('\n').trim()
    if (text) blocks.push({ kind: kindOf(text), text })
    bucket = []
  }
  for (const line of body.split(/\r?\n/)) {
    if (line.trim().startsWith('```')) fenced = !fenced
    if (!fenced && !line.trim()) { flush(); continue }
    bucket.push(line)
  }
  flush()
  return blocks
}

function readIssue(slug) {
  const file = join(CONTENT, slug, 'issue.md')
  if (!existsSync(file)) return null
  const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw)
  if (!head) return null
  const fields = []
  for (const line of head[1].split(/\r?\n/)) {
    const at = line.indexOf(':')
    if (at < 0) continue
    const key = line.slice(0, at).trim()
    if (!key) continue
    fields.push({ key, value: line.slice(at + 1).trim() })
  }
  return { slug, fields, blocks: splitBlocks(raw.slice(head[0].length).trim()) }
}

function writeIssue(slug, fields, blocks) {
  if (!Array.isArray(fields) || !Array.isArray(blocks)) return { ok: false, message: '字段或正文格式不对' }
  if (blocks.length > MAX_BLOCKS) return { ok: false, message: `段落太多（上限 ${MAX_BLOCKS}）` }
  const clean = []
  for (const field of fields) {
    const key = String((field && field.key) || '').trim()
    const value = String((field && field.value) || '')
    if (!key) continue
    if (!FIELD_KEY_RE.test(key)) return { ok: false, message: `字段名不合法：${key}` }
    if (/[\r\n]/.test(value)) return { ok: false, message: `「${key}」不能换行` }
    clean.push({ key, value })
  }
  if (!clean.length) return { ok: false, message: 'frontmatter 不能为空' }
  const bodyBlocks = []
  for (const block of blocks) {
    const text = String((block && block.text) || '').trim()
    if (!text) continue
    if (text.length > MAX_BLOCK_CHARS) return { ok: false, message: '有一段太长了' }
    bodyBlocks.push({ kind: kindOf(text), text })
  }
  const out = `---\n${clean.map(f => `${f.key}: ${f.value}`).join('\n')}\n---\n\n${bodyBlocks.map(b => b.text).join('\n\n')}\n`
  if (out.length > MAX_TOTAL_CHARS) return { ok: false, message: '正文总长度超限' }
  writeFileSync(join(CONTENT, slug, 'issue.md'), out, 'utf8')
  return { ok: true }
}

export function listIssues() {
  if (!existsSync(CONTENT)) return []
  return readdirSync(CONTENT, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('_'))
    .map(d => {
      const issueFile = join(CONTENT, d.name, 'issue.md')
      return {
        slug: d.name,
        title: titleOf(d.name),
        updated: existsSync(issueFile) ? statSync(issueFile).mtimeMs : 0,
        wechat: existsSync(join(OUT, d.name, 'wechat.html')),
        cards: cardsOf(d.name).length,
      }
    })
    .sort((a, b) => b.updated - a.updated)
}

/* 面板里的“出稿”就是把 CLI 那四步按顺序跑一遍：build → render → check。
   子进程的 stdout/stderr 落到临时文件而不是管道：桌面端（Electron）下 process.execPath
   是 GUI 可执行文件，要用 ELECTRON_RUN_AS_NODE 才当 node 跑；同时避开管道缓冲上限。 */
function run(script, args, timeoutMs) {
  return new Promise(resolve => {
    const scratch = mkdtempSync(join(tmpdir(), 'publish-pipeline-'))
    const outPath = join(scratch, 'out.log')
    const errPath = join(scratch, 'err.log')
    const outFd = openSync(outPath, 'w')
    const errFd = openSync(errPath, 'w')
    const env = { ...process.env, NO_COLOR: '1' }
    if (process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'

    let done = false
    const child = spawn(process.execPath, [join(PIPELINE_ROOT, script), ...args], {
      cwd: PIPELINE_ROOT, env, stdio: ['ignore', outFd, errFd], windowsHide: true,
    })
    closeSync(outFd)
    closeSync(errFd)

    const settle = timedOut => {
      if (done) return
      done = true
      clearTimeout(timer)
      let out = ''
      let err = ''
      try { out = readFileSync(outPath, 'utf8') } catch { /* 没写 */ }
      try { err = readFileSync(errPath, 'utf8') } catch { /* 没写 */ }
      try { rmSync(scratch, { recursive: true, force: true }) } catch { /* 忽略 */ }
      resolve({ script, code: timedOut ? 1 : (child.exitCode ?? 1), out, err, timedOut })
    }

    const timer = setTimeout(() => { try { child.kill('SIGKILL') } catch { /* 已退出 */ } settle(true) }, timeoutMs)
    child.on('error', error => { if (!done) { done = true; clearTimeout(timer); resolve({ script, code: 1, out: '', err: String((error && error.message) || error), timedOut: false }) } })
    child.on('close', () => settle(false))
  })
}

function tail(text, n = 30) {
  return text.trim().split(/\r?\n/).slice(-n).join('\n')
}

export function createHandler() {
  return async function handler(req, res) {
    try {
      const url = new URL(req.url, 'http://local')
      let path = url.pathname
      if (path.startsWith('/publish-pipeline')) path = path.slice('/publish-pipeline'.length)
      path = path.replace(/\/+$/, '') || '/'

      if (req.method === 'GET' && (path === '/' || path === '/index.html')) {
        return send(res, 200, readFileSync(PANEL_FILE, 'utf8'), 'text/html; charset=utf-8')
      }

      if (req.method === 'GET' && path === '/api/state') {
        return json(res, 200, { ok: true, root: PIPELINE_ROOT, issues: listIssues() })
      }

      if (req.method === 'POST' && path === '/api/new') {
        const body = await readBody(req)
        if (!isSlug(body.slug)) return json(res, 400, { ok: false, message: 'slug 只能用中文、字母、数字、点、连字符' })
        const args = [body.slug]
        if (body.type === 'analysis') args.push('--type=analysis')
        if (typeof body.theme === 'string' && body.theme) args.push('--theme=' + body.theme)
        const r = await run('new.mjs', args, 30000)
        return json(res, r.code === 0 ? 200 : 400, {
          ok: r.code === 0,
          message: r.code === 0 ? `已建立 content/${body.slug}` : tail(r.err || r.out, 10),
          slug: body.slug,
        })
      }

      if (req.method === 'POST' && path === '/api/publish') {
        const body = await readBody(req)
        if (!isSlug(body.slug)) return json(res, 400, { ok: false, message: 'slug 只能用中文、字母、数字、点、连字符' })
        const targets = Array.isArray(body.targets)
          ? body.targets.filter(t => t === 'wechat' || t === 'xhs')
          : ['wechat', 'xhs']
        if (!targets.length) return json(res, 400, { ok: false, message: '至少选一个出口' })

        const steps = []
        steps.push(await run('build.mjs', [body.slug, '--target=' + (targets.length === 2 ? 'both' : targets[0])], 120000))
        if (targets.includes('xhs')) steps.push(await run('render.mjs', [body.slug], 300000))
        steps.push(await run('check.mjs', [body.slug, '--target=' + (targets.length === 2 ? 'both' : targets[0])], 120000))

        const failed = steps.find(s => s.code !== 0 || s.timedOut)
        const report = steps
          .map(s => `[$ ${s.script}]\n${tail((s.out || '') + (s.err ? '\n' + s.err : ''), 24)}`)
          .join('\n\n')
        return json(res, 200, {
          ok: !failed,
          slug: body.slug,
          passed: !failed,
          message: (failed ? `卡在 ${failed.script}${failed.timedOut ? '（超时）' : ''}` : '体检通过') + '\n\n' + report,
        })
      }

      if (req.method === 'GET' && path === '/api/themes') {
        const slug = url.searchParams.get('slug')
        if (!isSlug(slug)) return json(res, 400, { ok: false, message: '参数不对' })
        return json(res, 200, { ok: true, current: themeIdOf(slug), themes: listThemes() })
      }

      if (req.method === 'POST' && path === '/api/theme') {
        const body = await readBody(req)
        if (!isSlug(body.slug)) return json(res, 400, { ok: false, message: '参数不对' })
        const id = typeof body.theme === 'string' ? body.theme : ''
        if (!setTheme(body.slug, id)) return json(res, 400, { ok: false, message: `没有这个主题：${id}` })
        const built = await run('build.mjs', [body.slug, '--target=wechat'], 120000)
        return json(res, built.code === 0 ? 200 : 400, {
          ok: built.code === 0,
          slug: body.slug,
          theme: id,
          message: built.code === 0 ? '已换主题，公众号按新配色重排；卡片需重新出稿才同步' : tail(built.err || built.out, 10),
        })
      }

      if (req.method === 'GET' && path === '/api/fonts') {
        const slug = url.searchParams.get('slug')
        if (!isSlug(slug)) return json(res, 400, { ok: false, message: '参数不对' })
        return json(res, 200, { ok: true, current: fontIdOf(slug), fonts: listFonts() })
      }

      if (req.method === 'POST' && path === '/api/font') {
        const body = await readBody(req)
        if (!isSlug(body.slug)) return json(res, 400, { ok: false, message: '参数不对' })
        const id = typeof body.font === 'string' ? body.font : ''
        if (!setFont(body.slug, id)) return json(res, 400, { ok: false, message: `没有这个字体：${id}` })
        const built = await run('build.mjs', [body.slug, '--target=both'], 120000)
        return json(res, built.code === 0 ? 200 : 400, {
          ok: built.code === 0,
          slug: body.slug,
          font: id,
          message: built.code === 0
            ? '已换字体，公众号与卡片页按新字体重排；卡片 PNG 需重新出稿'
            : tail(built.err || built.out, 10),
        })
      }

      if (req.method === 'GET' && path === '/api/issue') {
        const slug = url.searchParams.get('slug')
        if (!isSlug(slug)) return json(res, 400, { ok: false, message: '参数不对' })
        const doc = readIssue(slug)
        if (!doc) return json(res, 404, { ok: false, message: '读不到 issue.md（这一期还没建？）' })
        return json(res, 200, {
          ok: true,
          slug,
          fields: doc.fields,
          blocks: doc.blocks,
          theme: themeIdOf(slug),
          font: fontIdOf(slug),
        })
      }

      if (req.method === 'POST' && path === '/api/issue') {
        const body = await readBody(req)
        if (!isSlug(body.slug)) return json(res, 400, { ok: false, message: '参数不对' })
        const saved = writeIssue(body.slug, body.fields, body.blocks)
        if (!saved.ok) return json(res, 400, { ok: false, message: saved.message })
        // 存完立刻重排公众号：面板里改完就能在预览里看到
        const built = await run('build.mjs', [body.slug, '--target=wechat'], 120000)
        return json(res, 200, {
          ok: built.code === 0,
          slug: body.slug,
          message: built.code === 0
            ? `已保存 content/${body.slug}/issue.md，公众号已重排`
            : `已保存，但重排失败：\n${tail(built.err || built.out, 12)}`,
        })
      }

      if (req.method === 'GET' && path === '/api/wechat') {
        const slug = url.searchParams.get('slug')
        if (!isSlug(slug)) return json(res, 400, { ok: false, message: '参数不对' })
        const file = join(OUT, slug, 'wechat.html')
        if (!existsSync(file)) return json(res, 404, { ok: false, message: '这一期还没出稿，先点“出稿”' })
        return send(res, 200, readFileSync(file), 'text/html; charset=utf-8')
      }

      if (req.method === 'GET' && path === '/api/card') {
        const slug = url.searchParams.get('slug')
        const idx = Number(url.searchParams.get('i'))
        if (!isSlug(slug) || !Number.isInteger(idx) || idx < 1) return json(res, 400, { ok: false, message: '参数不对' })
        const file = cardsOf(slug)[idx - 1]
        if (!file) return json(res, 404, { ok: false, message: '没有这张卡' })
        const abs = join(OUT, slug, 'xhs', file)
        res.writeHead(200, {
          'content-type': 'image/png',
          'content-length': statSync(abs).size,
          'cache-control': 'no-store',
        })
        return createReadStream(abs).pipe(res)
      }

      return json(res, 404, { ok: false, message: '没有这个接口：' + path })
    } catch (e) {
      try { json(res, 500, { ok: false, message: String((e && e.message) || e) }) } catch { /* 已断开 */ }
    }
  }
}
