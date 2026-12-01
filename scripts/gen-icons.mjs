import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outDir = join(__dirname, '..', 'public', 'icons')
await mkdir(outDir, { recursive: true })

const monogram = `<g stroke="#ffffff" stroke-width="40" stroke-linecap="round" stroke-linejoin="round" fill="none">
  <path d="M146 348 V164 L256 300 L366 164 V348"/>
  <path d="M256 176 V352"/>
</g>`

const grad = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#10b981"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs>`

function badgeSvg(whiteBg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${whiteBg ? '<rect width="512" height="512" fill="#ffffff"/>' : ''}
  ${grad}
  <rect x="36" y="36" width="440" height="440" rx="126" fill="url(#g)"/>
  ${monogram}
</svg>`
}

function maskableSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${grad}
  <rect width="512" height="512" fill="url(#g)"/>
  <g transform="translate(256 256) scale(0.6) translate(-256 -256)">${monogram}</g>
</svg>`
}

const jobs = [
  ['icon-192.png', 192, badgeSvg(false)],
  ['icon-512.png', 512, badgeSvg(false)],
  ['apple-touch-icon.png', 180, badgeSvg(true)],
  ['maskable-192.png', 192, maskableSvg()],
  ['maskable-512.png', 512, maskableSvg()],
]

for (const [name, size, svg] of jobs) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(join(outDir, name))
  console.log('generated icons/' + name)
}
console.log('Done.')
