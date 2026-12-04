/**
 * Host 半边。
 *
 * 1. 随包分发的 skill（skills/publish-pipeline/SKILL.md）注册成 skill provider，
 *    装完在技能列表里就能看到「发布流水线」。
 * 2. HTTP 入口（lib/routes.js）：/publish-pipeline/ 面板页面 + /publish-pipeline/api/*。
 * 3. 浏览器半边在 client.js：左侧栏入口 + 主区域面板。
 *
 * 真正的干活代码仍是包根的 build/render/check/new 四个 .mjs，面板与 agent 跑的是同一套。
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHandler } from './lib/routes.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SKILL_DIRS = [join(ROOT, 'skills')]
const RANK = 600
const INVOCATION = { modelInvocable: true, userInvocable: true }

export const name = 'publish-pipeline'
export const inject = ['skills', 'webServer']

function parse(file) {
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!m) return null
  const field = k => (m[1].match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) || [])[1]?.trim().replace(/^(["'])(.*)\1$/, '$2')
  const skillName = field('name')
  const description = field('description')
  return skillName && description ? { name: skillName, description, body: text.slice(m[0].length) } : null
}

function readSkills(dirs) {
  return [].concat(dirs).flatMap(dir => {
    if (!existsSync(dir)) return []
    return readdirSync(dir, { withFileTypes: true })
      .filter(d => d.isDirectory() && existsSync(join(dir, d.name, 'SKILL.md')))
      .map(d => ({ dir: join(dir, d.name), file: join(dir, d.name, 'SKILL.md'), ...parse(join(dir, d.name, 'SKILL.md')) }))
      .filter(s => s.name)
  })
}

function createSkillProvider() {
  const candidate = s => ({
    name: s.name,
    description: s.description,
    path: s.file,
    invocation: INVOCATION,
    source: 'bundled',
    provider: 'publish-pipeline',
    rank: RANK,
    locator: s.dir,
    resourceBase: { kind: 'directory', path: s.dir },
  })
  return {
    name: 'publish-pipeline',
    async list() {
      return readSkills(SKILL_DIRS).map(candidate)
    },
    async get(c) {
      const s = readSkills(SKILL_DIRS).find(x => x.dir === c.locator && x.name === c.name)
      if (!s) return undefined
      const { rank, locator, ...summary } = candidate(s)
      return { ...summary, content: s.body.replaceAll('<SKILL_ROOT>', s.dir) }
    },
  }
}

export function apply(ctx) {
  ctx.effect(() => ctx.skills.registerProvider(() => createSkillProvider()))
  ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: '/publish-pipeline', handler: createHandler() }),
    'dsh-publish-pipeline: /publish-pipeline',
  )
}
