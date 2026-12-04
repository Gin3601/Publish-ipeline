// Host 半边的 HTTP 入口：左侧栏面板页面 + 三类操作，前缀挂在 /publish-pipeline。
// 面板（lib/panel.html）自己 fetch 这里的 /api/*，与 agent 用 CLI 跑同一套脚本。
import { existsSync, readFileSync, readdirSync, statSync, createReadStream, mkdtempSync, mkdirSync, openSync, closeSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CONTENT = join(ROOT, 'content')
const OUT = join(ROOT, 'out')
const PANEL_FILE = join(ROOT, 'lib', 'panel.html')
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
    const child = spawn(process.execPath, [join(ROOT, script), ...args], {
      cwd: ROOT, env, stdio: ['ignore', outFd, errFd], windowsHide: true,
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
        return json(res, 200, { ok: true, root: ROOT, issues: listIssues() })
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
