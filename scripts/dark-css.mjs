// Тун режими CSS'ини app/globals.css'дан автоматик ясайди:
//   node scripts/dark-css.mjs   →   app/theme-dark.css
// Ҳар бир ёруғ фон, ёруғ чегара ва тўқ матн ранги учун [data-theme="dark"] жуфти ҳосил бўлади.
// Ранг тони (hue) сақланади, фақат ёруғлиги алмашади, шунинг учун яшил огоҳлантириш тунда ҳам яшил қолади.
// globals.css ўзгарса, скриптни қайта ишга туширинг.
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = fs.readFileSync(path.join(root, 'app', 'globals.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const SCOPE = '[data-theme="dark"]'

// ---------- Ранг ёрдамчилари ----------
function parse(c) {
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c)
  if (m) {
    const h = m[1].length === 3 ? m[1].split('').map((x) => x + x).join('') : m[1]
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1)
  }
  m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)$/i.exec(c)
  return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null
}
function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
const out = (h, s, l, a) => (a < 1 ? `hsla(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%, ${a})` : `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`)

// role: bg — фон, text — матн, border — чегара. null қайтса, ранг ўзгармайди.
function mapColor(c, role) {
  const p = parse(c)
  if (!p) return null
  const [h, s, l] = hsl(p), a = p[3]
  const gray = s < 0.25
  if (role === 'bg') {
    if (l < 0.78) return null // тўқ ва тўйинган фонлар (тугмалар) ўзгармайди
    if (l > 0.97 && a < 0.5) return null // расм устидаги оқ хира қатламлар
    if (gray) return out(222, 0.38, l >= 0.99 ? 0.13 : l >= 0.94 ? 0.16 : 0.2, a)
    return out(h, Math.min(s, 0.55), 0.17, a)
  }
  if (role === 'border') {
    if (l < 0.78) return null
    return gray ? out(222, 0.3, 0.24, a) : out(h, Math.min(s, 0.5), 0.3, a)
  }
  if (l > 0.5) return null // оқ ва ёруғ матн ўзгармайди
  if (gray) return out(215, 0.25, l < 0.2 ? 0.92 : l < 0.36 ? 0.82 : 0.7, a)
  return out(h, Math.min(s, 0.85), 0.7, a)
}

const ROLE = {
  background: 'bg', 'background-color': 'bg', 'background-image': 'bg',
  color: 'text', fill: 'text', 'caret-color': 'text',
  border: 'border', 'border-color': 'border', 'border-top': 'border', 'border-bottom': 'border',
  'border-left': 'border', 'border-right': 'border', 'border-top-color': 'border', 'border-bottom-color': 'border',
  'border-left-color': 'border', 'border-right-color': 'border', outline: 'border',
}
const COLOR = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\([^)]*\)/g

function darkDecls(body) {
  const res = []
  for (const decl of body.split(';')) {
    const i = decl.indexOf(':')
    if (i < 0) continue
    const prop = decl.slice(0, i).trim().toLowerCase(), value = decl.slice(i + 1).trim()
    const role = ROLE[prop]
    if (!role) continue
    let changed = false
    const next = value.replace(COLOR, (c) => { const m = mapColor(c, role); if (m) { changed = true; return m } return c })
    if (changed) res.push(`${prop}: ${next}`)
  }
  return res
}
const scopeSel = (sel) => sel.split(',').map((s) => s.trim()).filter(Boolean)
  .map((s) => (/^(html|:root)\b/.test(s) ? s.replace(/^(html|:root)/, `$1${SCOPE}`) : `${SCOPE} ${s}`)).join(',\n')

// Оддий CSS ўқувчи: қоидалар, @media (ичкарисига киради), @keyframes (ташлаб кетилади).
function walk(css) {
  const parts = []
  let i = 0
  while (i < css.length) {
    const open = css.indexOf('{', i)
    if (open < 0) break
    const head = css.slice(i, open).trim()
    let depth = 1, j = open + 1
    while (depth && j < css.length) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++ }
    const inner = css.slice(open + 1, j - 1)
    if (head.startsWith('@media') || head.startsWith('@supports')) {
      const nested = walk(inner)
      if (nested.length) parts.push(`${head} {\n${nested.map((r) => '  ' + r.replace(/\n/g, '\n  ')).join('\n')}\n}`)
    } else if (!head.startsWith('@') && !head.includes('data-theme')) {
      const decls = darkDecls(inner)
      if (decls.length) parts.push(`${scopeSel(head)} { ${decls.join('; ')}; }`)
    }
    i = j
  }
  return parts
}

const rules = walk(src)
const header = `/* АВТОМАТИК ЯСАЛГАН — қўлда ўзгартирманг. Манба: app/globals.css, скрипт: scripts/dark-css.mjs */\n`
fs.writeFileSync(path.join(root, 'app', 'theme-dark.css'), header + rules.join('\n') + '\n')
console.log(`theme-dark.css: ${rules.length} rules`)
