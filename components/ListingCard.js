'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { localize } from '@/lib/translit'
import { normalizePhone } from '@/lib/validation'
import { StarsDisplay } from './Stars'
import ProfessionIcon from './ProfessionIcon'
import Link from 'next/link'
import AudioPlayer from './AudioPlayer'
import VerifiedBadge, { ShopName } from './VerifiedBadge'
import { attrPills } from '@/lib/attrs'
import { formatPrice } from '@/lib/format'
import { fuelKey, transmissionKey, isGoods } from '@/lib/categories'
import TypeIcon from './TypeIcon'
import Icon from './Icon'
import ServiceTile from './ServiceGlyph'
import { listingTitle } from '@/lib/listingTitle'
import SafetyActions from './SafetyActions'
import LikeButton from './LikeButton'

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

export default function ListingCard({ listing, onOpenReviews, onCart, onNeedLogin }) {
  const { t, lang, incView, incCall, getRating, getStats, favorites, toggleFavorite, openChat, myUid } = useStore()
  const ref = useOnceView(listing.id, incView)
  const rating = getRating(listing.id)
  const stats = getStats(listing.id)
  const isHouse = listing.type === 'house'
  const isEmployer = listing.type === 'employer'
  const fav = (favorites || []).includes(listing.id)

  const images = (listing.images && listing.images.length ? listing.images : [])
  const [idx, setIdx] = useState(0)
  const [imgErr, setImgErr] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)
  const [shared, setShared] = useState(false)
  const goods = isGoods(listing.type)
  const isService = listing.type === 'service'

  const pn = normalizePhone(listing.phone)
  const phoneDisplay = pn.ok ? pn.value : (listing.phone || '')
  const phoneDial = pn.ok ? '+' + pn.digits : String(listing.phone || '').replace(/[^\d+]/g, '')

  // Буюм ва машина номлари (iPhone, Chevrolet...) транслитерация қилинмайди.
  const titleText = goods || isService ? listingTitle(listing, t) : localize(listingTitle(listing, t), lang)
  // Улашиш ҳаволаси: жорий домендаги эълон саҳифаси.
  const shareUrl = `${typeof window === 'undefined' ? 'https://mish.uz' : window.location.origin}/listing/${listing.id}`

  const mine = !!myUid && listing.ownerKey === myUid
  const hoursLeft = listing.urgentExpiresAt ? Math.max(1, Math.ceil((listing.urgentExpiresAt - Date.now()) / 3600000)) : 0

  // Муддат: яна неча кун фаол.
  const daysLeft = Math.max(0, Math.ceil(((listing.expiresAt || 0) - Date.now()) / 86400000))

  // Харитада кўриш учун манзил сўрови (туман, вилоят).
  const mapQuery = [listing.district, listing.region, 'Uzbekistan'].filter(Boolean).join(', ')
  const hasPoint = Number.isFinite(listing.latitude) && Number.isFinite(listing.longitude)
  const mapYandex = hasPoint
    ? `https://yandex.com/maps/?pt=${listing.longitude},${listing.latitude}&z=16&l=map`
    : `https://yandex.com/maps/?text=${encodeURIComponent(mapQuery)}`
  const mapGoogle = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hasPoint ? `${listing.latitude},${listing.longitude}` : mapQuery)}`

  const telegramUrl = listing.telegram
    ? `https://t.me/${String(listing.telegram).replace(/^@/, '')}`
    : `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(titleText)}`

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

  // Улашиш: мобилда тизим менюси, акс ҳолда ҳаволани нусхалаш.
  const shareListing = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: titleText, text: titleText, url: shareUrl })
        return
      }
    } catch {
      return
    }
    try {
      await navigator.clipboard.writeText(shareUrl)
      setShared(true)
      setTimeout(() => setShared(false), 2000)
    } catch {
      /* нусхалаш имконсиз */
    }
  }

  const priceUnit = goods || isService ? '' : isHouse
    ? listing.rentType === 'daily' ? t('perDay') : listing.rentType === 'monthly' ? t('perMonth') : ''
    : isEmployer
      ? listing.salaryUnit === 'monthly' ? t('perMonth') : t('perDay')
      : t('perDay')

  const pills = attrPills(listing.type, listing.attrs, lang)
  const areaFloor = []
  if (isHouse) {
    if (listing.area) areaFloor.push(`${listing.area} m²`)
    if (listing.floor) areaFloor.push(`${listing.floor}${listing.attrs?.floorsTotal && !String(listing.floor).includes('/') ? '/' + listing.attrs.floorsTotal : ''} ${t('floorWord')}`)
  }

  return (
    <article className="card" ref={ref}>
      <div className="card-media">
        {images.length > 0 ? (
          <>
            <img
              src={imgErr ? HOUSE_PLACEHOLDER : images[idx]}
              alt={titleText}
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
        ) : isHouse ? (
          <img loading="lazy" decoding="async" src={HOUSE_PLACEHOLDER} alt="" className="card-img" />
        ) : isService ? (
          <div className="card-avatar-wrap"><ServiceTile kind={listing.attrs?.kind} size={84} /></div>
        ) : goods ? (
          <div className="card-avatar-wrap"><TypeIcon type={listing.type} size={76} /></div>
        ) : (
          <div className={'card-avatar-wrap' + (isEmployer ? ' employer' : '')}>
            <div className="card-avatar">
              <ProfessionIcon profession={listing.profession} size={40} />
            </div>
            <span className={'card-prof-badge' + (isEmployer ? ' employer' : '')}>
              <ProfessionIcon profession={listing.profession} size={15} />
              {isEmployer
                ? `${t('lookingFor')}: ${localize(listing.profession || t('noProfession'), lang)}`
                : localize(listing.profession || t('noProfession'), lang)}
            </span>
          </div>
        )}

        {listing.urgent && <span className="badge badge-urgent">🔥 {t('badgeUrgent')}{hoursLeft ? ' · ' + t('nHours', { n: hoursLeft }) : ''}</span>}
        {!listing.urgent && listing.topUntil > Date.now() && <span className="badge badge-urgent badge-top">🔥 TOP</span>}
        <span className="badge badge-views">👁 {stats.views}</span>
        <span className={'card-days' + (daysLeft <= 0 ? ' expired' : daysLeft <= 5 ? ' soon' : '')}>
          {daysLeft > 0 ? `📅 ${t('daysActive', { n: daysLeft })}` : `⌛ ${t('expired')}`}
        </span>
        <span className="card-like">
          <LikeButton kind="listing" id={listing.id} count={listing.likes} own={mine} variant="media" onNeedLogin={onNeedLogin} />
        </span>
      </div>

      <div className="card-body">
        <div className="card-head">
          <h3 className="card-title">
            {isEmployer && <span className="title-tag">{t('hiring')}</span>}
            {titleText}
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

        <div className="card-author-row">
          <span className="author-avatar">{localize(listing.name, lang)?.charAt(0).toUpperCase() || '•'}</span>
          <div className="author-info">
            <strong className="author-name">{localize(listing.name, lang)}</strong>
            <span className="author-loc">📍 {localize(listing.district, lang)}, {localize(listing.region, lang)}</span>
          </div>
          {listing.verified && <VerifiedBadge />}
        </div>

        {listing.shop && (
          <Link className="card-shop" href={'/shop/' + listing.shop.slug}>
            <ShopName shop={listing.shop} as="span" prefix="🏪 " />
          </Link>
        )}

        {pills.length > 0 && <div className="card-meta">{pills.map((p) => <span className="meta-pill" key={p}>{p}</span>)}</div>}

        {(isHouse && (areaFloor.length > 0 || listing.rooms)) ? (
          <div className="card-meta">
            {areaFloor.length > 0 ? (
              <span className="meta-pill">📐 {areaFloor.join(' • ')}</span>
            ) : (
              <span className="meta-pill">🛏️ {listing.rooms} {t('roomsWord')}</span>
            )}
          </div>
        ) : null}

        {listing.type === 'auto' && (
          <div className="card-meta">
            {listing.carYear && <span className="meta-pill">📆 {listing.carYear}</span>}
            {listing.carMileage !== '' && listing.carMileage != null && <span className="meta-pill">🛣️ {Number(listing.carMileage).toLocaleString('ru-RU')} km</span>}
            {listing.carFuel && <span className="meta-pill">⛽ {t(fuelKey(listing.carFuel))}</span>}
            {listing.carTransmission && <span className="meta-pill">⚙️ {t(transmissionKey(listing.carTransmission))}</span>}
          </div>
        )}

        {listing.voiceUrl && <AudioPlayer src={listing.voiceUrl} seconds={listing.voiceSeconds} />}

        {listing.desc && <p className="card-desc">{localize(listing.desc, lang)}</p>}

        <div className="card-price-row">
          <div className="card-price">
            <strong>{isService && !listing.price ? t('priceNegotiable') : formatPrice(listing.price, listing.currency)}{listing.priceMax > listing.price ? ' – ' + formatPrice(listing.priceMax, listing.currency) : ''}</strong>
            {priceUnit && <span>{priceUnit}</span>}
          </div>
        </div>

        {onCart && !mine && (
          <div className="card-actions">
            <button type="button" className="btn btn-ghost" onClick={() => onCart(listing, false)}>🛒 {t('cartAdd')}</button>
            <button type="button" className="btn btn-primary" onClick={() => onCart(listing, true)}>📦 {t('cartOrderTg')}</button>
          </div>
        )}

        {/* Хизмат: тезкор «Чақириш» ва «Чат орқали буюртма». */}
        {isService ? (
          <div className="svc-actions">
            <button type="button" className="svc-call" onClick={handleCall}>
              <Icon name="phone" size={18} strokeWidth={2.1} /> {t('serviceCall')}
            </button>
            {revealed && (
              <div className="svc-number">
                <a href={`tel:${phoneDial}`}>{phoneDisplay || t('noPhone')}</a>
                <button type="button" className="icon-btn" onClick={copyPhone} title={t('copyNumber')} aria-label={t('copyNumber')}>
                  <Icon name={copied ? 'check' : 'copy'} size={16} />
                </button>
              </div>
            )}
            {!mine && (
              <button type="button" className="svc-chat" onClick={() => openChat({ listingId: listing.id, peer: listing.ownerKey, title: titleText, peerName: listing.name })}>
                <Icon name="chat" size={18} strokeWidth={2.1} /> {t('serviceChat')}
              </button>
            )}
          </div>
        ) : !revealed ? (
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

        {!mine && !isService && (
          <button
            type="button"
            className="btn btn-chat"
            onClick={() => openChat({ listingId: listing.id, peer: listing.ownerKey, title: titleText, peerName: listing.name })}
          >
            💬 {t('chatWrite')}
          </button>
        )}

        {!goods && !isService && (
          <div className="card-map-row">
            <a className="btn-map" href={mapYandex} target="_blank" rel="noreferrer">🟡 Yandex Maps</a>
            <a className="btn-map" href={mapGoogle} target="_blank" rel="noreferrer">🔵 Google Maps</a>
          </div>
        )}

        <div className="card-foot-row">
          <button className="btn-link reviews-link" onClick={() => onOpenReviews(listing)}>
            ⭐ {t('reviewsBtn')} {rating.count > 0 ? `· ${rating.count}` : ''}
          </button>
          <div className="foot-actions">
            {/* Сақлаб қўйиш (севимлилар) — лайкдан алоҳида белги. */}
            <button
              className={'icon-btn fav save' + (fav ? ' on' : '')}
              onClick={() => toggleFavorite(listing.id)}
              title={t('favorite')}
              aria-label={t('favorite')}
              aria-pressed={fav}
            >
              <Icon name="bookmark" size={18} strokeWidth={2} />
            </button>
            <button className="icon-btn" onClick={shareListing} title={t('share')} aria-label={t('share')}>
              {shared ? '✓' : '🔗'}
            </button>
            {!mine && <SafetyActions type="listing" id={listing.id} ownerUid={listing.ownerKey} ownerName={listing.name} />}
          </div>
        </div>
      </div>
    </article>
  )
}
