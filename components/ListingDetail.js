'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { localize } from '@/lib/translit'
import { normalizePhone } from '@/lib/validation'
import { attrPills } from '@/lib/attrs'
import { fuelKey, transmissionKey } from '@/lib/categories'
import { listingText } from '@/lib/listingText'
import { StarsDisplay } from './Stars'
import AudioPlayer from './AudioPlayer'
import VerifiedBadge, { ShopName } from './VerifiedBadge'
import SafetyActions from './SafetyActions'
import LikeButton from './LikeButton'
import ListingMediaPh from './ListingMediaPh'
import Icon, { BrandIcon } from './Icon'
import ShopMap from './ShopMap'
import Distance from './Distance'

// Тўлиқ эълон: расмлар галереяси, тавсиф, харита, шарҳлар ва пастда доим кўринадиган «Qo'ng'iroq» / «Chat».
// overlay=true — рўйхат устида очиладиган ойна; акс ҳолда /listing/[id] саҳифаси.
export default function ListingDetail({ listing, overlay = false, onClose, onOpenReviews, onCart, onNeedLogin }) {
  const { t, lang, incCall, getRating, getStats, favorites, toggleFavorite, openChat, myUid, account, showNotice } = useStore()
  const gallery = useRef(null)
  const [idx, setIdx] = useState(0)
  const [broken, setBroken] = useState({})
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)
  const [shared, setShared] = useState(false)
  const [toSaved, setToSaved] = useState('') // '' | 'busy' | 'done'

  const { title, price, unit, place, goods, isService, isHouse, isEmployer } = listingText(listing, t, lang)
  const images = (listing.images || []).filter((_, i) => !broken[i])
  const rating = getRating(listing.id)
  const stats = getStats(listing.id)
  const fav = (favorites || []).includes(listing.id)
  const mine = !!myUid && listing.ownerKey === myUid
  const daysLeft = Math.max(0, Math.ceil(((listing.expiresAt || 0) - Date.now()) / 86400000))
  const hoursLeft = listing.urgentExpiresAt ? Math.max(1, Math.ceil((listing.urgentExpiresAt - Date.now()) / 3600000)) : 0

  const pn = normalizePhone(listing.phone)
  const phoneDisplay = pn.ok ? pn.value : (listing.phone || '')
  const phoneDial = pn.ok ? '+' + pn.digits : String(listing.phone || '').replace(/[^\d+]/g, '')
  const shareUrl = `${typeof window === 'undefined' ? 'https://mish.uz' : window.location.origin}/listing/${listing.id}`
  const telegramUrl = listing.telegram ? `https://t.me/${String(listing.telegram).replace(/^@/, '')}` : ''

  const mapQuery = [listing.district, listing.region, 'Uzbekistan'].filter(Boolean).join(', ')
  const hasPoint = Number.isFinite(listing.latitude) && Number.isFinite(listing.longitude)
  const mapYandex = hasPoint
    ? `https://yandex.com/maps/?pt=${listing.longitude},${listing.latitude}&z=16&l=map`
    : `https://yandex.com/maps/?text=${encodeURIComponent(mapQuery)}`
  const mapGoogle = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hasPoint ? `${listing.latitude},${listing.longitude}` : mapQuery)}`

  // Хусусиятлар (эмодзисиз).
  const specs = [...attrPills(listing.type, listing.attrs, lang)]
  if (isHouse) {
    if (listing.rooms) specs.unshift(`${listing.rooms} ${t('roomsWord')}`)
    if (listing.area) specs.push(`${listing.area} m²`)
    if (listing.floor) specs.push(`${listing.floor}${listing.attrs?.floorsTotal && !String(listing.floor).includes('/') ? '/' + listing.attrs.floorsTotal : ''} ${t('floorWord')}`)
  }
  if (listing.type === 'auto') {
    if (listing.carYear) specs.unshift(String(listing.carYear))
    if (listing.carMileage !== '' && listing.carMileage != null) specs.push(`${Number(listing.carMileage).toLocaleString('ru-RU')} km`)
    if (listing.carFuel) specs.push(t(fuelKey(listing.carFuel)))
    if (listing.carTransmission) specs.push(t(transmissionKey(listing.carTransmission)))
  }
  if ((listing.type === 'work' || isEmployer) && listing.profession) specs.unshift(localize(listing.profession, lang))

  useEffect(() => {
    if (!overlay) return undefined
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('sheet-open')
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('sheet-open') }
  }, [overlay]) // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = () => {
    const el = gallery.current
    if (el) setIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
  }
  const slide = (dir) => {
    const el = gallery.current
    if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' })
  }

  const call = () => {
    incCall(listing.id)
    setRevealed(true)
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
    if (/Android|iPhone|iPad|iPod|Windows Phone|Mobile/i.test(ua)) window.location.href = `tel:${phoneDial}`
  }

  const copyPhone = async () => {
    try {
      await navigator.clipboard.writeText(phoneDisplay || phoneDial)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* нусхалаш имконсиз */ }
  }

  // Улашиш: мобилда тизим менюси, акс ҳолда ҳаволани нусхалаш.
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title, text: title, url: shareUrl }); return }
    } catch { return }
    try {
      await navigator.clipboard.writeText(shareUrl)
      setShared(true)
      setTimeout(() => setShared(false), 2000)
    } catch { /* нусхалаш имконсиз */ }
  }

  const chat = () => openChat({ listingId: listing.id, peer: listing.ownerKey, title, peerName: listing.name })

  // v17: эълонни «Saqlangan xabarlar»га узатиш.
  const sendToSaved = async () => {
    if (!account) { onNeedLogin?.(); return }
    if (toSaved === 'busy') return
    setToSaved('busy')
    const r = await api('/api/saved', { account, method: 'POST', body: { fromListing: listing.id } })
    setToSaved(r.ok ? 'done' : '')
    showNotice(t(r.ok ? 'savedDone' : r.error === 'saved_not_ready' ? 'savedNotReady' : r.error === 'auth' ? 'errRelogin' : 'chatError'), r.ok ? '' : 'error')
  }

  const body = (
    <article className={'ld' + (overlay ? ' ld-overlay-card' : '')}>
      <div className="ld-media">
        {images.length > 0 ? (
          <div className="ld-gallery" ref={gallery} onScroll={onScroll}>
            {images.map((src, i) => (
              <img key={src + i} src={src} alt={i ? '' : title} loading={i ? 'lazy' : 'eager'} decoding="async" onError={() => setBroken((b) => ({ ...b, [listing.images.indexOf(src)]: true }))} />
            ))}
          </div>
        ) : (
          <div className="ld-ph"><ListingMediaPh listing={listing} size={96} /></div>
        )}
        {images.length > 1 && (
          <>
            <button type="button" className="ld-nav prev" onClick={() => slide(-1)} aria-label="prev"><Icon name="back" size={20} strokeWidth={2.4} /></button>
            <button type="button" className="ld-nav next" onClick={() => slide(1)} aria-label="next"><Icon name="chevron" size={20} strokeWidth={2.4} /></button>
            <span className="ld-counter">{Math.min(idx + 1, images.length)} / {images.length}</span>
          </>
        )}
        <div className="ld-top">
          {overlay
            ? <button type="button" className="ld-round" onClick={onClose} aria-label={t('close')}><Icon name="back" size={21} strokeWidth={2.3} /></button>
            : <span />}
          <span className="ld-top-right">
            <button type="button" className="ld-round" onClick={share} aria-label={t('share')} title={t('share')}><Icon name={shared ? 'check' : 'share'} size={19} strokeWidth={2.1} /></button>
            <button type="button" className={'ld-round' + (toSaved === 'done' ? ' sent' : '')} onClick={sendToSaved} disabled={toSaved === 'busy'} aria-label={t('savedForward')} title={t('savedForward')}><Icon name={toSaved === 'done' ? 'check' : 'forward'} size={19} strokeWidth={2.1} /></button>
            <button type="button" className={'ld-round' + (fav ? ' on' : '')} onClick={() => toggleFavorite(listing.id)} aria-pressed={fav} aria-label={t('favorite')} title={t('favorite')}><Icon name="bookmark" size={19} strokeWidth={2.1} /></button>
            <LikeButton kind="listing" id={listing.id} count={listing.likes} own={mine} variant="media" onNeedLogin={onNeedLogin} />
          </span>
        </div>
      </div>

      <div className="ld-body">
        <div className="ld-price">{price}{unit && <span> {unit}</span>}</div>
        <h1 className="ld-title">{isEmployer && <b className="ltile-tag">{t('hiring')}</b>}{title}</h1>

        <div className="ld-badges">
          {listing.urgent && <span className="ld-badge hot"><Icon name="flame" size={13} /> {t('badgeUrgent')}{hoursLeft ? ' · ' + t('nHours', { n: hoursLeft }) : ''}</span>}
          {!listing.urgent && listing.topUntil > Date.now() && <span className="ld-badge gold"><Icon name="flame" size={13} /> TOP</span>}
          {listing.verified && <VerifiedBadge />}
          {rating.count > 0
            ? <button type="button" className="ld-badge rate" onClick={() => onOpenReviews?.(listing)}><StarsDisplay value={rating.avg} size={13} /> {rating.avg} ({rating.count})</button>
            : <span className="ld-badge">{t('badgeNew')}</span>}
        </div>

        {place && <p className="ld-place"><Icon name="pin" size={16} strokeWidth={2} /> {place}</p>}
        <Distance item={listing} ask />

        {specs.length > 0 && <div className="ld-specs">{specs.map((s) => <span key={s}>{s}</span>)}</div>}

        {onCart && !mine && (
          <div className="ld-cart">
            <button type="button" className="btn btn-ghost" onClick={() => onCart(listing, false)}><Icon name="bag" size={17} /> {t('cartAdd')}</button>
            <button type="button" className="btn btn-primary" onClick={() => onCart(listing, true)}><Icon name="send" size={17} /> {t('cartOrderTg')}</button>
          </div>
        )}

        {listing.voiceUrl && <AudioPlayer src={listing.voiceUrl} seconds={listing.voiceSeconds} />}

        {listing.desc && (
          <section className="ld-sec">
            <h2>{t('ldDesc')}</h2>
            <p className="ld-desc">{localize(listing.desc, lang)}</p>
          </section>
        )}

        <section className="ld-sec">
          <h2>{t('ldSeller')}</h2>
          <div className="ld-seller">
            <span className="author-avatar">{localize(listing.name, lang)?.charAt(0).toUpperCase() || '•'}</span>
            <span className="ld-seller-main">
              <strong>{localize(listing.name, lang)}</strong>
              {listing.shop && <Link className="ld-shop" href={'/shop/' + listing.shop.slug}><Icon name="store" size={14} /> <ShopName shop={listing.shop} as="span" /></Link>}
            </span>
            {telegramUrl && <a className="ld-round flat" href={telegramUrl} target="_blank" rel="noreferrer" aria-label="Telegram" title="Telegram"><BrandIcon name="telegram" size={26} /></a>}
          </div>
        </section>

        {(hasPoint || (!goods && !isService)) && (
          <section className="ld-sec">
            <h2>{t('ldMap')}</h2>
            {hasPoint && <ShopMap lat={listing.latitude} lng={listing.longitude} radius={500} />}
            {listing.landmark && <p className="ld-place">🧭 {t('lpLandmark')}: {listing.landmark}</p>}
            <div className="ld-maps">
              <a className="ld-map" href={mapYandex} target="_blank" rel="noreferrer"><Icon name="pin" size={16} strokeWidth={2} /> Yandex Maps</a>
              <a className="ld-map" href={mapGoogle} target="_blank" rel="noreferrer"><Icon name="pin" size={16} strokeWidth={2} /> Google Maps</a>
            </div>
          </section>
        )}

        <button type="button" className="ld-reviews" onClick={() => onOpenReviews?.(listing)}>
          <Icon name="chat" size={18} /> <span>{t('reviewsBtn')}</span>
          {rating.count > 0 && <em>{rating.count}</em>}
          <Icon name="chevron" size={18} className="ld-chev" />
        </button>

        <div className="ld-foot">
          <span><Icon name="eye" size={15} /> {stats.views}</span>
          <span className={daysLeft <= 0 ? 'expired' : ''}><Icon name="clock" size={15} /> {daysLeft > 0 ? t('daysActive', { n: daysLeft }) : t('expired')}</span>
          {!mine && <span className="ld-safety"><SafetyActions type="listing" id={listing.id} ownerUid={listing.ownerKey} ownerName={listing.name} /></span>}
        </div>
      </div>

      <div className="ld-bar">
        {mine ? (
          <p className="ld-own">{t('ownListing')}</p>
        ) : (
          <>
            {revealed ? (
              <span className="ld-call shown">
                <a href={`tel:${phoneDial}`}><Icon name="phone" size={18} strokeWidth={2.1} /> {phoneDisplay || t('noPhone')}</a>
                <button type="button" onClick={copyPhone} aria-label={t('copyNumber')} title={t('copyNumber')}><Icon name={copied ? 'check' : 'copy'} size={17} /></button>
              </span>
            ) : (
              <button type="button" className="ld-call" onClick={call}><Icon name="phone" size={18} strokeWidth={2.1} /> <span>{t('call')}</span></button>
            )}
            <button type="button" className="ld-chat" onClick={chat}><Icon name="chat" size={18} strokeWidth={2.1} /> <span>{t('navChat')}</span></button>
          </>
        )}
      </div>
    </article>
  )

  if (!overlay) return body
  return (
    <div className="ld-overlay" role="dialog" aria-modal="true" aria-label={title}>
      {body}
    </div>
  )
}
