import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import zlib from 'node:zlib'
import { decodePng } from './lib/png.mjs'

const ROOT = dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
const slug = argv.find(a => !a.startsWith('--'))
const onlyArg = (argv.find(a => a.startsWith('--only=')) || '').split('=')[1] || ''
if (!slug) { console.error('用法：node render.mjs <slug> [--only=id1,id2]'); process.exit(1) }
const outDir = join(ROOT, 'out', slug)
const allIds = readFileSync(join(outDir, 'xhs-ids.txt'), 'utf8').trim().split(',')
const only = onlyArg ? new Set(onlyArg.split(',').map(s => s.trim()).filter(Boolean)) : null
const wanted = allIds.map((id, i) => ({ id, i })).filter(x => !only || only.has(x.id))
if (!wanted.length) { console.error('--only 里的 id 都不在这一期里'); process.exit(1) }
const capture = join(outDir, 'xhs-capture.html')
const full = join(outDir, '.xhs-full.png')
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

/* ---------- PNG 编码 ---------- */
const T = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c } return t })()
const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0 }
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
const encodePng = (w, h, rgba) => {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  const stride = w * 4
  const raw = Buffer.alloc((stride + 1) * h)
  for (let y = 0; y < h; y++) { raw[y * (stride + 1)] = 0; rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride) }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

/* ---------- 截图 ---------- */
const H = allIds.length * 1440
execFileSync(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--allow-file-access-from-files', '--force-device-scale-factor=1',
  `--window-size=1080,${H}`, '--virtual-time-budget=8000',
  `--screenshot=${full}`, 'file:///' + capture.replace(/\\/g, '/')
], { stdio: 'ignore' })

const { width, height, data } = decodePng(full)
const dir = join(outDir, 'xhs')
mkdirSync(dir, { recursive: true })
wanted.forEach(({ id, i }) => {
  const top = i * 1440
  if (top + 1440 > height) throw new Error(`截图高度 ${height} 不够切第 ${i + 1} 张`)
  const buf = Buffer.alloc(1080 * 1440 * 4)
  for (let y = 0; y < 1440; y++) {
    const s = ((top + y) * width) * 4
    data.copy(buf, y * 1080 * 4, s, s + 1080 * 4)
  }
  writeFileSync(join(dir, `${id}.png`), encodePng(1080, 1440, buf))
  console.log(`${id}.png  1080×1440`)
})
rmSync(full, { force: true })
console.log(`→ out/${slug}/xhs/`)

