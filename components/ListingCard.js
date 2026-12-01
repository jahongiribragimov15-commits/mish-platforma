'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { localize } from '@/lib/translit'
import { normalizePhone } from '@/lib/validation'
import { StarsDisplay } from './Stars'

const viewedOnce = new Set()

const HOUSE_PLACEHOLDER =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 260'>
      <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
      <stop offset='0' stop-color='#dbeafe'/><stop offset='1' stop-color='#dcfce7'/></linearGradient></defs>
      <rect width='400' height='260' fill='url(#g)'/>
      <path d='M110 150 L200 85 L290 150' fill='none' stroke='#93c5fd' stroke-width='8' stroke-linecap='round' stroke-linejoin='round'/>
      <rect x='135' y='150' width='130' height='80' rx='8' fill='#bfdbfe'/>
      <rect x='185' y='185' width='30' height='45' rx='4' fill='#60a5fa'/>
      <rect x='148' y='165' width='22' height='22' rx='3' fill='#eff6ff'/>
      <rect x='230' y='165' width='22' height='22' rx='3' fill='#eff6ff'/>
    </svg>`
  )

function formatPrice(price, currency) {
  if (price === null || price === undefined || price === '') return ''
  const n = Number(price)
  if (Number.isNaN(n)) return String(price)
  const s = n.toLocaleString('ru-RU').replace(/\u00A0/g, ' ')
  return currency === '$' ? `$${s}` : `${s} so'm`
}

function useOnceView(id, incView) {
  const ref = useRef(null)
  useEffect(() => {
    if (viewedOnce.has(id)) return
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && !viewedOnce.has(id)) {
          viewedOnce.add(id)
          incView(id)
          io.disconnect()
        }
      })
    }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [id, incView])
  return ref
}

export default function ListingCard({ listing, onOpenReviews }) {
  const { t, lang, incView, incCall, getRating, getStats, reportListing } = useStore()
  const ref = useOnceView(listing.id, incView)
  const rating = getRating(listing.id)
  const stats = getStats(listing.id)
  const isHouse = listing.type === 'house'
  const isEmployer = listing.type === 'employer'

  const images = (listing.images && listing.images.length ? listing.images : [])
  const [idx, setIdx] = useState(0)
  const [imgErr, setImgErr] = useState(false)
  const [reported, setReported] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)

  const pn = normalizePhone(listing.phone)
  const phoneDisplay = pn.ok ? pn.value : (listing.phone || '')
  const phoneDial = pn.ok ? '+' + pn.digits : String(listing.phone || '').replace(/[^\d+]/g, '')

  const telegramUrl = listing.telegram
    ? `https://t.me/${String(listing.telegram).replace(/^@/, '')}`
    : `https://t.me/share/url?url=${encodeURIComponent('MISH')}&text=${encodeURIComponent(listing.name || '')}`

  const handleCall = () => {
    incCall(listing.id)
    setRevealed(true)
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
    const isMobile = /Android|iPhone|iPad|iPod|Windows Phone|Mobile/i.test(ua)
    if (isMobile) window.location.href = `tel:${phoneDial}`
  }

  const copyPhone = async () => {
    const text = phoneDisplay || phoneDial
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* нусхалаш имконсиз */
    }
  }

  const handleReport = () => {
    if (reported) return
    reportListing(listing.id)
    setReported(true)
  }

  const priceUnit = isHouse
    ? listing.rentType === 'daily' ? t('perDay') : listing.rentType === 'monthly' ? t('perMonth') : ''
    : isEmployer
      ? listing.salaryUnit === 'monthly' ? t('perMonth') : t('perDay')
      : t('perDay')

  return (
    <article className="card" ref={ref}>
      <div className="card-media">
        {isHouse ? (
          images.length > 0 ? (
            <>
              <img
                src={imgErr ? HOUSE_PLACEHOLDER : images[idx]}
                alt={listing.name}
                className="card-img"
                loading="lazy"
                onError={() => setImgErr(true)}
              />
              {images.length > 1 && (
                <>
                  <button className="slide-nav prev" onClick={() => { setImgErr(false); setIdx((i) => (i - 1 + images.length) % images.length) }} aria-label="prev">‹</button>
                  <button className="slide-nav next" onClick={() => { setImgErr(false); setIdx((i) => (i + 1) % images.length) }} aria-label="next">›</button>
                  <div className="slide-dots">
                    {images.map((_, i) => (
                      <button key={i} className={'dot' + (i === idx ? ' on' : '')} onClick={() => { setImgErr(false); setIdx(i) }} aria-label={`photo ${i + 1}`} />
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <img src={HOUSE_PLACEHOLDER} alt="" className="card-img" />
          )
        ) : (
          <div className={'card-avatar-wrap' + (isEmployer ? ' employer' : '')}>
            <div className="card-avatar">{isEmployer ? '🧑‍💼' : (listing.name || 'M').charAt(0).toUpperCase()}</div>
            <span className={'card-prof-badge' + (isEmployer ? ' employer' : '')}>
              {isEmployer ? `🧑‍💼 ${t('lookingFor')}: ${localize(listing.profession || t('noProfession'), lang)}` : localize(listing.profession || t('noProfession'), lang)}
            </span>
          </div>
        )}

        {listing.urgent && <span className="badge badge-urgent">🔥 {t('badgeUrgent')}</span>}
        {listing.verified && <span className="badge badge-verified">✓ {t('verifiedBadge')}</span>}
        <span className="badge badge-views">👁 {stats.views}</span>
      </div>

      <div className="card-body">
        <div className="card-head">
          <h3 className="card-title">
            {isEmployer && <span className="title-tag">{t('hiring')}</span>}
            {localize(listing.name, lang)}
          </h3>
          {rating.count > 0 ? (
            <div className="card-rating">
              <StarsDisplay value={rating.avg} size={15} />
              <span className="rating-text">{rating.avg} ★ ({rating.count} {t('reviewsCount')})</span>
            </div>
          ) : (
            <span className="badge-new">✨ {t('badgeNew')}</span>
          )}
        </div>

        <div className="card-meta">
          <span className="meta-pill">📍 {localize(listing.district, lang)}, {localize(listing.region, lang)}</span>
          {isHouse && listing.rooms ? <span className="meta-pill">🛏️ {listing.rooms} {t('roomsWord')}</span> : null}
          {(listing.type === 'work' || isEmployer) && listing.profession ? (
            <span className="meta-pill">🛠️ {localize(listing.profession, lang)}</span>
          ) : null}
        </div>

        {listing.desc && <p className="card-desc">{localize(listing.desc, lang)}</p>}

        <div className="card-stats-row">
          <span className="stat-chip">👁 {stats.views} <em>{t('viewsWord')}</em></span>
          <span className="stat-chip">📞 {stats.calls} <em>{t('callsWord')}</em></span>
        </div>

        <div className="card-price-row">
          <div className="card-price">
            <strong>{formatPrice(listing.price, listing.currency)}</strong>
            {priceUnit && <span>{priceUnit}</span>}
          </div>
        </div>

        {!revealed ? (
          <div className="card-actions">
            <button className="btn btn-call" onClick={handleCall}>
              📞 {t('call')}
            </button>
            <a className="btn btn-tg" href={telegramUrl} target="_blank" rel="noreferrer">
              ✈️ {t('telegram')}
            </a>
          </div>
        ) : (
          <div className="call-reveal">
            <a className="call-number" href={`tel:${phoneDial}`}>
              📞 {phoneDisplay || t('noPhone')}
            </a>
            <div className="call-reveal-actions">
              <button className="btn btn-call btn-copy" onClick={copyPhone}>
                {copied ? `✓ ${t('copied')}` : `📋 ${t('copyNumber')}`}
              </button>
              <a className="btn btn-tg btn-copy" href={telegramUrl} target="_blank" rel="noreferrer">
                ✈️ {t('telegram')}
              </a>
            </div>
          </div>
        )}

        <div className="card-foot-row">
          <button className="btn-link reviews-link" onClick={() => onOpenReviews(listing)}>
            ⭐ {t('reviewsBtn')} {rating.count > 0 ? `· ${rating.count}` : ''}
          </button>
          <button className={'btn-link report-link' + (reported ? ' done' : '')} onClick={handleReport} disabled={reported}>
            {reported ? `✓ ${t('reported')}` : `⚠️ ${t('report')}`}
          </button>
        </div>
      </div>
    </article>
  )
}
