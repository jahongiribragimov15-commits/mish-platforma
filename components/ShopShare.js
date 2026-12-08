'use client'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '@/lib/store'
import ShopGlyph from './ShopGlyph'
import { drawQr } from './ShopQr'
import Icon, { BrandIcon, VerifiedTick } from './Icon'

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch {
      return false
    }
  }
}

const dataUrlToFile = async (dataUrl, name) => new File([await (await fetch(dataUrl)).blob()], name, { type: 'image/png' })

// «📤 Дўконни / QR кодни улашиш»: Telegram, Instagram, WhatsApp ва дўстларга 1 босишда.
export default function ShopShare({ shop, onClose }) {
  const { t, showNotice } = useStore()
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}/shop/${shop.slug}`
  const text = t('shareText', { name: shop.name })
  const file = `mish-${shop.slug}-qr.png`

  useEffect(() => {
    let alive = true
    drawQr(shop, url, t('qrScan')).then((img) => { if (alive) setQr(img) }).catch(() => {})
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { alive = false; window.removeEventListener('keydown', onKey) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const open = (href) => window.open(href, '_blank', 'noopener,noreferrer')

  const copy = async () => {
    if (await copyText(url)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      showNotice(t('shareCopied'), 'posted')
    }
  }

  // Тизим менюси (телефонда): дўстларга, ихтиёрий илова орқали.
  const friends = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: shop.name, text, url }) } catch {}
      return
    }
    copy()
  }

  // Instagram веб орқали ҳавола қабул қилмайди: телефонда QR расми билан тизим менюсини очамиз
  // (Instagram Stories / Direct танланади), компьютерда — ҳаволани нусхалаб Instagram'ни очамиз.
  const instagram = async () => {
    try {
      if (qr && navigator.canShare) {
        const f = await dataUrlToFile(qr, file)
        if (navigator.canShare({ files: [f] })) {
          await navigator.share({ files: [f], title: shop.name, text: text + '\n' + url })
          return
        }
      }
    } catch (e) {
      if (e?.name === 'AbortError') return
    }
    await copyText(url)
    showNotice(t('shareIgHint'), 'posted')
    open('https://www.instagram.com/direct/inbox/')
  }

  const targets = [
    { key: 'telegram', label: 'Telegram', icon: <BrandIcon name="telegram" size={46} />, run: () => open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`) },
    { key: 'instagram', label: 'Instagram', icon: <BrandIcon name="instagram" size={46} />, run: instagram },
    { key: 'whatsapp', label: 'WhatsApp', icon: <BrandIcon name="whatsapp" size={46} />, run: () => open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}`) },
    { key: 'friends', label: t('shareFriends'), icon: <span className="share-ic friends"><Icon name="share" size={22} strokeWidth={2} /></span>, run: friends },
  ]

  return createPortal(
    <div className="sheet-overlay" onClick={onClose}>
      <div className="share-sheet" role="dialog" aria-modal="true" aria-label={t('shareTitle')} onClick={(e) => e.stopPropagation()}>
        <span className="sheet-grip" aria-hidden="true" />
        <div className="share-head">
          <div className="sheet-title">
            <span className="sheet-ic share"><Icon name="share" size={18} strokeWidth={2.1} /></span>
            <div>
              <h2>{t('shareTitle')}</h2>
              <p>{t('shareSub')}</p>
            </div>
          </div>
          <button type="button" className="sheet-x" onClick={onClose} aria-label={t('close')}><Icon name="close" size={20} /></button>
        </div>

        <div className="share-card">
          {shop.logo ? <img loading="lazy" decoding="async" className="share-logo" src={shop.logo} alt="" /> : <span className="share-logo"><ShopGlyph category={shop.category} size={24} /></span>}
          <div className="share-card-text">
            <strong>{shop.name}{shop.verified && <VerifiedTick size={15} />}</strong>
            <span>{url.replace(/^https?:\/\//, '')}</span>
          </div>
          <button type="button" className={'share-copy' + (copied ? ' done' : '')} onClick={copy}>
            <Icon name={copied ? 'check' : 'copy'} size={17} strokeWidth={2.1} /> {copied ? t('copied') : t('shareCopy')}
          </button>
        </div>

        <div className="share-targets">
          {targets.map((x) => (
            <button key={x.key} type="button" className={'share-target ' + x.key} onClick={x.run}>
              {x.icon}
              <span>{x.label}</span>
            </button>
          ))}
        </div>

        <div className="share-qr">
          <div className="share-qr-img">
            {qr ? <img loading="lazy" decoding="async" src={qr} alt={'QR · ' + shop.name} /> : <span className="spin" />}
          </div>
          <div className="share-qr-side">
            <strong><Icon name="qr" size={18} /> {t('shareQr')}</strong>
            <p>{t('shareQrHint')}</p>
            <a className={'btn btn-primary share-qr-dl' + (qr ? '' : ' disabled')} href={qr || undefined} download={file} aria-disabled={!qr}>
              <Icon name="download" size={18} strokeWidth={2.1} /> {t('shareQrDownload')}
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
