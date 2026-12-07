'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { shopIcon } from '@/lib/shops'
import PageShell from './PageShell'
import ShopEditor from './ShopEditor'
import ShopMap from './ShopMap'
import ListingCard from './ListingCard'
import AddListingModal from './AddListingModal'
import ReviewsModal from './ReviewsModal'
import ListingResults from './ListingResults'
import { ShopName } from './VerifiedBadge'
import SeoSummary from './SeoSummary'
import ShopQr from './ShopQr'
import ShopOrders from './ShopOrders'
import CartModal, { useCart, cartTotal } from './ShopCart'
import { useListings } from '@/lib/useListings'
import SafetyActions from './SafetyActions'
import Icon from './Icon'
import SocialLinks from './SocialLinks'
import { StorefrontSkeleton } from './Skeleton'

const ERRORS = { shops_not_ready: 'shopsNotReady', not_found: 'shopNotFound', not_configured: 'errConfig', network: 'errNetwork' }

function Storefront({ slug, summary, openAccount }) {
  const { t, account, hydrated, myUid, openChat, blockedSet, unblockPerson } = useStore()
  const [shop, setShop] = useState(null)
  const [error, setError] = useState('')
  const [editor, setEditor] = useState(false)
  const [adding, setAdding] = useState(false)
  const [review, setReview] = useState(null)

  useEffect(() => {
    if (!hydrated) return
    let alive = true
    api('/api/shops/' + encodeURIComponent(slug), { account }).then((r) => {
      if (!alive) return
      if (r.ok) { setShop(r.shop); setError('') }
      else { setShop(null); setError(ERRORS[r.error] || 'shopLoadError') }
    })
    return () => { alive = false }
  }, [slug, hydrated, myUid]) // eslint-disable-line react-hooks/exhaustive-deps

  const [cartOpen, setCartOpen] = useState(false)
  const cart = useCart(shop?.id)
  const owner = !!shop && !!myUid && shop.ownerKey === myUid
  const goods = useListings(shop ? { shop: shop.id, mine: owner } : null)

  if (error) return <div className="empty"><div className="empty-emoji">🏪</div><h3>{t(error)}</h3><Link className="btn btn-primary" href="/shops">{t('shopsTitle')}</Link></div>
  if (!shop) return summary ? <SeoSummary summary={summary} /> : <StorefrontSkeleton />
  if (!owner && blockedSet.has(shop.ownerKey)) {
    return (
      <div className="empty">
        <span className="done-badge red"><Icon name="block" size={44} /></span>
        <h3>{t('shopBlockedNote')}</h3>
        <button type="button" className="btn btn-ghost" onClick={() => unblockPerson(shop.ownerKey)}>{t('unblock')}</button>
      </div>
    )
  }

  const mine = owner
  const toCart = (l, now) => {
    if (now) { cart.ensure(l); setCartOpen(true) }
    else cart.add(l)
  }
  const hasPoint = shop.latitude != null && shop.longitude != null

  const chat = () => {
    if (!account) { openAccount(); return }
    openChat({ listingId: 'shop-' + shop.id, peer: shop.ownerKey, title: shop.name, peerName: shop.name })
  }

  return (
    <section className="section">
      <div className="storefront">
        {shop.banner ? <img className="shop-banner" src={shop.banner} alt="" /> : <div className="shop-banner placeholder" />}
        <div className="storefront-body">
          {shop.logo ? <img className="shop-logo big" src={shop.logo} alt="" /> : <span className="shop-logo big">{shopIcon(shop.category)}</span>}
          <ShopName shop={shop} as="h1" />
          <p className="storefront-meta">{shopIcon(shop.category)} {t('shopCat_' + shop.category)}{shop.hours ? ' · 🕘 ' + shop.hours : ''}</p>
          {shop.address && <p className="storefront-meta">📍 {shop.address}</p>}
          {shop.description && <p>{shop.description}</p>}
          <SocialLinks telegram={shop.telegram} instagram={shop.instagram} whatsapp={shop.whatsapp} size={40} className="storefront-socials" />
          {shop.hidden && <p className="form-error">{t('adminHidden')}</p>}
          <div className="shops-hero-actions">
            {mine ? (
              <>
                <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>+ {t('shopAddItem')}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditor(true)}>⚙️ {t('shopEdit')}</button>
                <button type="button" className="btn btn-ghost" onClick={() => openChat({})}>💬 {t('myMessages')}</button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" onClick={chat}>💬 {t('shopChat')}</button>
            )}
            <ShopQr shop={shop} />
            {shop.phone && <a className="btn btn-call" href={'tel:' + shop.phone.replace(/[^\d+]/g, '')}>📞 {t('call')}</a>}
          </div>
          {!mine && (
            <div className="safety-row">
              <SafetyActions type="shop" id={shop.id} ownerUid={shop.ownerKey} ownerName={shop.name} variant="buttons" />
            </div>
          )}
        </div>
      </div>

      <h2 className="section-title">🛍️ {t('shopGoods')} · {goods.total}</h2>
      <ListingResults result={goods} onOpenReviews={setReview} onCart={mine ? undefined : toCart} empty={<p className="chat-note">{t('shopNoGoods')}</p>} />

      {mine && <ShopOrders shop={shop} />}

      {cart.count > 0 && !mine && (
        <button type="button" className="cart-bar" onClick={() => setCartOpen(true)}>
          <span>🛒 {cart.count} · {cartTotal(cart.items)}</span>
          <strong>📦 {t('cartOrderTg')}</strong>
        </button>
      )}
      {cartOpen && <CartModal shop={shop} cart={cart} onClose={() => setCartOpen(false)} />}

      {hasPoint && (
        <div className="shop-map">
          <h2 className="section-title">📍 {t('shopOnMap')}</h2>
          <ShopMap lat={shop.latitude} lng={shop.longitude} />
          <a className="btn-map" href={`https://yandex.com/maps/?pt=${shop.longitude},${shop.latitude}&z=16&l=map`} target="_blank" rel="noreferrer">🟡 Yandex Maps</a>
        </div>
      )}

      {editor && (
        <ShopEditor
          shop={shop}
          onClose={() => setEditor(false)}
          onSaved={(s) => {
            setEditor(false)
            setShop(s)
            if (s.slug !== slug) window.location.replace('/shop/' + s.slug)
          }}
        />
      )}
      <AddListingModal open={adding} shop={shop} onClose={() => setAdding(false)} />
      <ReviewsModal open={!!review} listing={review} onClose={() => setReview(null)} />
    </section>
  )
}

export default function StorefrontView({ slug, summary }) {
  return <PageShell>{(p) => <Storefront slug={slug} summary={summary} {...p} />}</PageShell>
}
