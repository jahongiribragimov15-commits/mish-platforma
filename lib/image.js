// Расмларни браузернинг ўзида сиқиш: WebP (қўлланмаса JPEG), 150–250 КБ оралиғида.
// Телефондаги 3–8 МБ ли сурат 20–40 баробар кичраяди, кўринадиган сифат сақланади.
export const MAX_IMAGE_BYTES = 230 * 1024

const bytesOf = (dataUrl) => Math.floor(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4)

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e) }
    img.src = url
  })
}

export function encodeCanvas(canvas, quality) {
  const webp = canvas.toDataURL('image/webp', quality)
  if (webp.startsWith('data:image/webp')) return webp
  // Эски Safari WebP ёзолмайди: JPEG (шаффоф жойлар оқ бўлади).
  const flat = document.createElement('canvas')
  flat.width = canvas.width
  flat.height = canvas.height
  const ctx = flat.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, flat.width, flat.height)
  ctx.drawImage(canvas, 0, 0)
  return flat.toDataURL('image/jpeg', quality)
}

export async function compressImage(file, { maxSide = 1600, maxBytes = MAX_IMAGE_BYTES, quality = 0.86 } = {}) {
  const img = await loadImage(file)
  const original = Math.max(img.naturalWidth, img.naturalHeight) || maxSide
  let side = Math.min(maxSide, original)
  let q = quality
  for (;;) {
    const scale = Math.min(1, side / original)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round((img.naturalWidth || side) * scale))
    canvas.height = Math.max(1, Math.round((img.naturalHeight || side) * scale))
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    const out = encodeCanvas(canvas, q)
    if (bytesOf(out) <= maxBytes || side <= 320) return out
    // Аввал сифатни, кейин ўлчамни камайтирамиз.
    if (q > 0.55) q -= 0.1
    else side = Math.round(side * 0.8)
  }
}

// Тайёр canvas'ни (муҳаррир натижаси) шу чеклов билан Blob'га айлантиради.
export async function compressCanvas(canvas, { maxBytes = MAX_IMAGE_BYTES, quality = 0.86 } = {}) {
  let current = canvas
  let q = quality
  for (;;) {
    const out = encodeCanvas(current, q)
    if (bytesOf(out) <= maxBytes || Math.max(current.width, current.height) <= 480) return (await fetch(out)).blob()
    if (q > 0.6) q -= 0.08
    else {
      const next = document.createElement('canvas')
      next.width = Math.max(1, Math.round(current.width * 0.85))
      next.height = Math.max(1, Math.round(current.height * 0.85))
      next.getContext('2d').drawImage(current, 0, 0, next.width, next.height)
      current = next
    }
  }
}

// Эски чақирувлар учун: fileToDataUrl(file, томон, сифат).
export function fileToDataUrl(file, maxSide, quality) {
  const options = {}
  if (maxSide > 100) options.maxSide = maxSide
  if (quality > 0 && quality <= 1) options.quality = quality
  return compressImage(file, options)
}
