'use client'
import { useState } from 'react'
import qrcode from 'qrcode-generator'
import { useStore } from '@/lib/store'

// Чоп этишга тайёр PNG: дўкон номи, QR ва манзил.
function drawQr(shop, url, hint) {
  const qr = qrcode(0, 'M')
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
  c.font = '30px sans-serif'
  c.fillText('MIŞ' + (shop.verified ? '  ✓' : ''), 450, 138)
  const left = (900 - size) / 2
  c.fillStyle = '#000000'
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < n; k++) if (qr.isDark(r, k)) c.fillRect(left + k * cell, 230 + r * cell, cell, cell)
  }
  c.fillStyle = '#0F1E3D'
  c.font = 'bold 32px sans-serif'
  c.fillText(hint, 450, 1020, 840)
  c.font = '30px sans-serif'
  c.fillText(url.replace(/^https?:\/\//, ''), 450, 1075, 840)
  return canvas.toDataURL('image/png')
}

export default function ShopQr({ shop }) {
  const { t } = useStore()
  const [image, setImage] = useState('')
  const open = () => setImage(drawQr(shop, `${window.location.origin}/shop/${shop.slug}`, t('qrScan')))

  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={open}>📱 {t('qrButton')}</button>
      {image && (
        <div className="modal-overlay" onClick={(e) => { e.stopPropagation(); setImage('') }}>
          <div className="modal qr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>📱 {shop.name}</h2>
              <button type="button" className="modal-close" onClick={() => setImage('')} aria-label="close">×</button>
            </div>
            <div className="modal-body">
              <img className="qr-image" src={image} alt={`/shop/${shop.slug}`} />
              <a className="btn btn-primary" href={image} download={`mish-${shop.slug}-qr.png`}>⬇️ {t('qrDownload')}</a>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
