'use client'
import qrcode from 'qrcode-generator'
import { BRAND, iconSvg, wordmarkSvg } from '@/lib/brandLogo'

const loadSvg = (svg) => new Promise((resolve) => {
  const img = new Image()
  img.onload = () => resolve(img)
  img.onerror = () => resolve(null)
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
})

// Чоп этишга тайёр PNG: дўкон номи, MIŞ логотипи, ўртасида логотипли QR ва манзил.
// QR "H" даражада: 30% гача шикастланса ҳам ўқилади, шунинг учун марказга логотип сиғади.
export async function drawQr(shop, url, hint) {
  const [mark, icon] = await Promise.all([
    loadSvg(wordmarkSvg({ ink: BRAND.ivory, road: BRAND.goldLight })),
    loadSvg(iconSvg({ size: 512 })),
  ])
  const qr = qrcode(0, 'H')
  qr.addData(url)
  qr.make()
  const n = qr.getModuleCount()
  const cell = Math.floor(720 / n)
  const size = cell * n
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 1120
  const c = canvas.getContext('2d')
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, 900, 1120)
  c.fillStyle = '#0F1E3D'
  c.fillRect(0, 0, 900, 170)
  c.textAlign = 'center'
  c.fillStyle = '#f3d9a0'
  c.font = 'bold 52px sans-serif'
  c.fillText(shop.name, 450, 85, 840)
  if (mark) {
    const h = 46, w = (h * 506) / 290
    c.drawImage(mark, 450 - w / 2 - (shop.verified ? 14 : 0), 106, w, h)
    if (shop.verified) { c.font = '30px sans-serif'; c.fillText('✓', 450 + w / 2 + 4, 140) }
  } else {
    c.font = '30px sans-serif'
    c.fillText('MIŞ' + (shop.verified ? '  ✓' : ''), 450, 138)
  }
  const left = (900 - size) / 2
  c.fillStyle = '#000000'
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < n; k++) if (qr.isDark(r, k)) c.fillRect(left + k * cell, 230 + r * cell, cell, cell)
  }
  if (icon) {
    const box = Math.round(size * 0.22), x = 450 - box / 2, y = 230 + size / 2 - box / 2
    c.fillStyle = '#ffffff'
    c.fillRect(x - 10, y - 10, box + 20, box + 20)
    c.drawImage(icon, x, y, box, box)
  }
  c.fillStyle = '#0F1E3D'
  c.font = 'bold 32px sans-serif'
  c.fillText(hint, 450, 1020, 840)
  c.font = '30px sans-serif'
  c.fillText(url.replace(/^https?:\/\//, ''), 450, 1075, 840)
  return canvas.toDataURL('image/png')
}
