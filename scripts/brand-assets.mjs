// MIŞ бренд файлларини lib/brandLogo.js геометриясидан қайта яратади:
//   node scripts/brand-assets.mjs
// Натижа: public/logo.svg, public/favicon.ico, public/icons/*.png, public/brand/*.svg, public/og-default.png
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import sharp from 'sharp'
import { BRAND, iconSvg, wordmarkSvg, logoMarkup, fitTransform } from '../lib/brandLogo.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const pub = (...p) => path.join(root, 'public', ...p)
const png = (svg, size) => sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toBuffer()

// SVG'лар
fs.writeFileSync(pub('logo.svg'), iconSvg() + '\n')
fs.writeFileSync(pub('brand', 'mish-icon.svg'), iconSvg() + '\n')
fs.writeFileSync(pub('brand', 'mish-logo.svg'), wordmarkSvg() + '\n')
fs.writeFileSync(pub('brand', 'mish-logo-light.svg'), wordmarkSvg({ ink: BRAND.ivory, road: BRAND.goldLight }) + '\n')

// PWA иконкалари: "any" — юмалоқ бурчакли плитка; "maskable" — тўлиқ фон, логотип хавфсиз доира ичида.
fs.writeFileSync(pub('icons', 'icon-192.png'), await png(iconSvg(), 192))
fs.writeFileSync(pub('icons', 'icon-512.png'), await png(iconSvg(), 512))
const maskable = iconSvg({ radius: 0, fill: 0.62 })
fs.writeFileSync(pub('icons', 'maskable-192.png'), await png(maskable, 192))
fs.writeFileSync(pub('icons', 'maskable-512.png'), await png(maskable, 512))
// Apple бурчакларни ўзи юмалоқлайди — тўлиқ квадрат керак.
fs.writeFileSync(pub('icons', 'apple-touch-icon.png'), await png(iconSvg({ radius: 0, fill: 0.74 }), 180))

// favicon.ico: 16, 32, 48 (кичик ўлчамда логотип каттароқ олинади)
const small = iconSvg({ radius: 96, fill: 0.86 })
const sizes = [16, 32, 48]
const images = await Promise.all(sizes.map((s) => png(small, s)))
const head = Buffer.alloc(6 + 16 * sizes.length)
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4)
let offset = head.length
sizes.forEach((s, i) => {
  const e = 6 + i * 16
  head.writeUInt8(s, e); head.writeUInt8(s, e + 1); head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3)
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6)
  head.writeUInt32LE(images[i].length, e + 8); head.writeUInt32LE(offset, e + 12)
  offset += images[i].length
})
fs.writeFileSync(pub('favicon.ico'), Buffer.concat([head, ...images]))

// OpenGraph расм (1200×630): Telegram/Facebook'да ҳавола олдидан кўринади.
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="${BRAND.navy}"/>
<g transform="translate(600 270) scale(1.25) translate(-235 -127)">${logoMarkup({ ink: BRAND.ivory, road: BRAND.goldLight })}</g>
<text x="600" y="540" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="38" fill="#C9D3E6">Ish · Uy · Avto · Bozor — bepul e'lonlar</text>
</svg>`
fs.writeFileSync(pub('og-default.png'), await sharp(Buffer.from(og)).png({ compressionLevel: 9 }).toBuffer())
console.log('brand assets ok')
