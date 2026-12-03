import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outDir = join(__dirname, '..', 'public', 'icons')
await mkdir(outDir, { recursive: true })

// Расмий MIŞ белгиси: тилларанг уйча + тўқ кўк "M".
const GOLD = '#B8924A'
const NAVY = '#0F1E3D'

const mark = `<g transform="translate(256 262) scale(SCALE) translate(-256 -262)">
  <path d="M256 70 L452 236 L452 424 Q452 448 428 448 L84 448 Q60 448 60 424 L60 236 Z" fill="${GOLD}"/>
  <path d="M170 388 V262 L256 348 L342 262 V388" fill="none" stroke="${NAVY}" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/>
</g>`

// Бурчаги юмалоқ, тўқ кўк фондаги белги (оддий иконка).
function badgeSvg(scale, radius) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect x="0" y="0" width="512" height="512" rx="${radius}" fill="${NAVY}"/>
  ${mark.replace('SCALE', scale)}
</svg>`
}

// Тўлиқ квадрат фон — maskable/Apple учун (химоя зонасига риоя).
function fullSvg(scale) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect x="0" y="0" width="512" height="512" fill="${NAVY}"/>
  ${mark.replace('SCALE', scale)}
</svg>`
}

const jobs = [
  ['icon-192.png', 192, badgeSvg(0.78, 116)],
  ['icon-512.png', 512, badgeSvg(0.78, 116)],
  ['apple-touch-icon.png', 180, fullSvg(0.82)],
  ['maskable-192.png', 192, fullSvg(0.7)],
  ['maskable-512.png', 512, fullSvg(0.7)],
]

for (const [name, size, svg] of jobs) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(join(outDir, name))
  console.log('generated icons/' + name)
}
console.log('Done.')
