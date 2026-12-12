'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { listingText } from '@/lib/listingText'
import LikeButton from './LikeButton'
import ListingMediaPh from './ListingMediaPh'
import Icon from './Icon'
import Distance from './Distance'

const viewedOnce = new Set()

// Карточка экранда ярмидан кўпи кўринганда «кўришлар» бир марта ҳисобланади.
function useOnceView(id, incView) {
  const ref = useRef(null)
  useEffect(() => {
    if (viewedOnce.has(id)) return undefined
    const el = ref.current
    if (!el) return undefined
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

// Ихчам карточка (2 устунли рўйхат учун): расм, нарх, сарлавҳа, жой. Босилса — тўлиқ эълон.
export default function ListingCard({ listing, onOpen, onNeedLogin }) {
  const { t, lang, incView, myUid } = useStore()
  const ref = useOnceView(listing.id, incView)
  const [imgErr, setImgErr] = useState(false)
  const { title, price, unit, city, isEmployer } = listingText(listing, t, lang)
  const image = !imgErr && listing.images?.[0]
  const count = listing.images?.length || 0
  const mine = !!myUid && listing.ownerKey === myUid
  const verified = listing.verified || listing.shop?.verified === true
  const top = !listing.urgent && listing.topUntil > Date.now()

  const open = (e) => {
    // Ctrl/Cmd билан — янги вкладкада алоҳида саҳифа.
    if (!onOpen || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    onOpen(listing)
  }

  return (
    <article className="ltile" ref={ref}>
      <a className="ltile-link" href={'/listing/' + listing.id} onClick={open} aria-label={title}>
        <span className="ltile-media">
          {image
            ? <img src={image} alt="" loading="lazy" decoding="async" onError={() => setImgErr(true)} />
            : <ListingMediaPh listing={listing} size={58} />}
          {(listing.urgent || top) && (
            <span className={'ltile-badge' + (top ? ' top' : '')}><Icon name="flame" size={12} /> {top ? 'TOP' : t('badgeUrgent')}</span>
          )}
          {count > 1 && <span className="ltile-count"><Icon name="image" size={12} strokeWidth={2} /> {count}</span>}
        </span>
        <span className="ltile-body">
          <strong className="ltile-price">{price}{unit && <em> {unit}</em>}</strong>
          <span className="ltile-title">{isEmployer && <b className="ltile-tag">{t('hiring')}</b>}{title}</span>
          {city && <span className="ltile-place"><Icon name="pin" size={12} strokeWidth={2} /> {city}</span>}
          <Distance item={listing} className="ltile-dist" />
        </span>
      </a>
      <span className="ltile-tr">
        {verified && <span className="ltile-ok" title={t('verifiedBadge')} aria-label={t('verifiedBadge')}><Icon name="check" size={12} strokeWidth={3.2} /></span>}
        <LikeButton kind="listing" id={listing.id} count={listing.likes} own={mine} variant="media" onNeedLogin={onNeedLogin} />
      </span>
    </article>
  )
}
