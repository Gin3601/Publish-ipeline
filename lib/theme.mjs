// 主题：只改 CSS 变量，不动版式。build 时把变量覆盖拼到样式表末尾。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const DEFAULT_THEME = 'su'
const THEME_DIR = join(import.meta.dirname || '', '..', 'templates', 'themes')
const DIR = THEME_DIR.replace(/\\/g, '/')

export function listThemes() {
  const idx = join(DIR, 'index.json')
  if (existsSync(idx)) return JSON.parse(readFileSync(idx, 'utf8').replace(/^\uFEFF/, ''))
  return readdirSync(DIR).filter(f => f.endsWith('.json') && f !== 'index.json')
    .map(f => JSON.parse(readFileSync(join(DIR, f), 'utf8').replace(/^\uFEFF/, '')))
    .map(t => ({ id: t.id, name: t.name, desc: t.desc, grad: t.grad || null }))
}

export function loadTheme(id = DEFAULT_THEME) {
  const p = join(DIR, `${id}.json`)
  if (!existsSync(p)) return JSON.parse(readFileSync(join(DIR, DEFAULT_THEME + '.json'), 'utf8').replace(/^\uFEFF/, ''))
  return JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
}

/** 读出这一期用的主题：content/<slug>/theme.txt → 回退 ink */
export function themeOf(contentDir) {
  const p = join(contentDir, 'theme.txt')
  if (!existsSync(p)) return loadTheme(DEFAULT_THEME)
  const id = readFileSync(p, 'utf8').replace(/^\uFEFF/, '').trim()
  return loadTheme(id || DEFAULT_THEME)
}

const vars = obj => Object.entries(obj || {}).map(([k, v]) => `  ${k}: ${v};`).join('\n')

export function themeCss(theme, target) {
  if (theme[target] && !theme[target]['--accent-2']) theme[target]['--accent-2'] = theme[target]['--accent']
  const varsBlock = vars(theme[target])

  const pal = Array.isArray(theme.palette) && theme.palette.length >= 2
    ? theme.palette
    : (theme.grad || [theme[target]['--accent'], theme[target]['--accent-2']])
  /* 只用三个色做渐变：首、中、尾，避免花 */
  const three = [pal[0], pal[Math.floor(pal.length / 2)], pal[pal.length - 1]]
  const grad = `linear-gradient(90deg, ${three.join(', ')})`
  const vertGrad = `linear-gradient(180deg, ${three.join(', ')})`

  let css = `/* theme: ${theme.id} · ${theme.name} · ${pal.length} 色 / 渐变用 3 色 */\n:root{\n${varsBlock}\n  --grad: ${grad};\n}`

  if (target === 'wechat') {
    css += `
.kicker b{color:var(--accent-2);}
h1{background:${grad}; -webkit-background-clip:text; background-clip:text; color:transparent;}
h1::after{content:''; display:block; width:170px; height:3px; margin-top:22px; background:${grad};}
h2 i{color:var(--accent-2);}
h2::before{content:''; display:block; height:1px; margin-bottom:30px; background:${grad}; opacity:.55;}
.colophon{border-top:1px solid transparent; border-image:${grad} 1;}
.lede{border-left:3px solid; border-image:${vertGrad} 1;}
a{color:var(--accent-2); border-bottom-color:var(--accent-2);}
code{color:var(--accent-2);}`
  } else {
    /* 默认：内容卡用纯色，只有封面/数据/出处用渐变 */
    css += `
.x-h1{color:var(--ink);}
.x-num{color:var(--accent);}
.x-kick{color:var(--accent-2);}
.x-row .lb{color:var(--accent-2);}
.x-accentbar .b{color:var(--accent-2);}
.type-cover .x-num{display:inline-block; background:${grad}; -webkit-background-clip:text; background-clip:text; color:transparent;}
.type-cover .x-h1{color:var(--ink);}
.type-cover .x-top::after{content:''; position:absolute; left:0; right:0; bottom:0; height:5px; background:${grad};}
.type-cover .x-top{position:relative; border-bottom:0; padding-bottom:16px;}
.type-data .x-kpi .v{background:${grad}; -webkit-background-clip:text; background-clip:text; color:transparent;}
.type-source .x-h1{background:${grad}; -webkit-background-clip:text; background-clip:text; color:transparent;}
.type-what .x-h1{color:var(--ink);}
.type-list .x-cell .n{color:var(--accent-2);}`
    three.forEach((c, i) => {
      css += `\n.x-matrix span.f:nth-child(3n+${i + 1}){background:${c};}`
    })
  }

  return css + '\n'
}


