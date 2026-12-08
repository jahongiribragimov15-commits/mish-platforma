// Дўкон учун SVG логотип вариантлари — браузерда, бир зумда яратилади.
import { shopPath } from './shopCategoryPaths'
import { encodeCanvas } from './image'

export const PALETTES = [
  ['#0F1E3D', '#B8924A', '#FFFFFF'],
  ['#065F46', '#34D399', '#FFFFFF'],
  ['#9F1239', '#FB7185', '#FFFFFF'],
  ['#4C1D95', '#A78BFA', '#FFFFFF'],
  ['#9A3412', '#FDBA74', '#FFFFFF'],
  ['#075985', '#38BDF8', '#FFFFFF'],
  ['#111827', '#FACC15', '#FFFFFF'],
]

const ENTITIES = { '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }
const esc = (s) => String(s).replace(/[<>&'"]/g, (c) => ENTITIES[c])

const initials = (name) => {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? Array.from(words[0])[0] + Array.from(words[1])[0] : Array.from(words[0] || 'M').slice(0, 2).join('')
  return letters.toUpperCase()
}

const FONT = "font-family='Segoe UI, Roboto, Helvetica, Arial, sans-serif' font-weight='800' text-anchor='middle'"

// Узун ном берилган кенгликка сиғдирилади.
function text(y, size, color, value, width = 400) {
  const fit = Array.from(value).length * size * 0.62 > width ? ` textLength='${width}' lengthAdjust='spacingAndGlyphs'` : ''
  return `<text x='256' y='${y}' ${FONT} font-size='${size}' fill='${color}'${fit}>${esc(value)}</text>`
}

const wrap = (body) => `<svg xmlns='http://www.w3.org/2000/svg' width='512' height='512' viewBox='0 0 512 512'>${body}</svg>`

// 3 хил услуб. seed — «яна вариант» учун.
export function makeLogos(name, category, palette, seed = 0) {
  const [dark, accent, light] = PALETTES[palette % PALETTES.length]
  const title = String(name || '').trim().slice(0, 22) || 'MIŞ'
  const mono = initials(title)
  // Соҳа иконкаси: маркази (x, y), ўлчами size.
  const icon = (x, y, size, color) => `<g transform='translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})' fill='none' stroke='${color}' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'><path d='${shopPath(category)}'/></g>`
  const grad = `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${dark}'/><stop offset='1' stop-color='${accent}'/></linearGradient></defs>`
  const r = [96, 150, 40][seed % 3]
  const angle = (seed * 37) % 360

  return [
    wrap(`${grad}<rect width='512' height='512' rx='${r}' fill='url(#g)'/><circle cx='430' cy='80' r='150' fill='${light}' opacity='.08'/>${text(296, 180, light, mono)}${text(430, 46, light, title)}`),
    wrap(`<rect width='512' height='512' rx='${r}' fill='${light}'/><circle cx='256' cy='206' r='146' fill='${dark}'/><circle cx='256' cy='206' r='166' fill='none' stroke='${accent}' stroke-width='12' stroke-dasharray='${200 + (seed % 4) * 60} 40' transform='rotate(${angle} 256 206)'/>${icon(256, 206, 150, light)}${text(458, 54, dark, title)}`),
    wrap(`<rect width='512' height='512' rx='${r}' fill='${dark}'/><path d='M256 40 L448 150 V362 L256 472 L64 362 V150 Z' fill='none' stroke='${accent}' stroke-width='14' stroke-linejoin='round'/>${icon(256, 132, 80, accent)}${text(300, 128, accent, mono)}${text(376, 34, light, title, 300)}`),
  ]
}

export const svgUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)

// Сақлаш учун SVG расмга айлантирилади (сервер SVG қабул қилмайди).
export function svgToImage(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 512
      canvas.getContext('2d').drawImage(img, 0, 0, 512, 512)
      resolve(encodeCanvas(canvas, 0.9))
    }
    img.onerror = reject
    img.src = svgUrl(svg)
  })
}
