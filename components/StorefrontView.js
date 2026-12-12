'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { shopPlace } from '@/lib/shops'
import { localize } from '@/lib/translit'
import ShopGlyph from './ShopGlyph'
import { CategoryTile } from './CategoryIcons'
import { compactNumber } from '@/lib/likes'
import PageShell from './PageShell'
import ShopEditor from './ShopEditor'
import ShopMap from './ShopMap'
import Distance from './Distance'
import AddListingModal from './AddListingModal'
import ReviewsModal from './ReviewsModal'
import ListingResults from './ListingResults'
import { ShopName } from './VerifiedBadge'
import SeoSummary from './SeoSummary'
import ShopShare from './ShopShare'
import ShopOrders from './ShopOrders'
import CartModal, { useCart, cartTotal } from './ShopCart'
import { useListings } from '@/lib/useListings'
import SafetyActions from './SafetyActions'
import Icon from './Icon'
import SocialLinks from './SocialLinks'
import { UsernameChip } from './UsernameField'
import FollowButton from './FollowButton'
import StoryViewer from './StoryViewer'
import { useStoryComposer } from './StoryComposer'
import { rememberSeen, readSeen } from './StoriesRow'
import { StorefrontSkeleton } from './Skeleton'
import { cached, remember } from '@/lib/swr'

const ERRORS = { shops_not_ready: 'shopsNotReady', not_found: 'shopNotFound', not_configured: 'errConfig', network: 'errNetwork' }

// Бурчакдаги «+»: Янги товар / Янги история / Созламалар.
function PlusMenu({ onProduct, onStory, onSettings }) {
  const { t } = useStore()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  const go = (fn) => () => { setOpen(false); fn() }
  return (
    <div className="sf-plus-wrap">
      <button type="button" className={'sf-plus' + (open ? ' open' : '')} onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label={t('shopNewMenu')} title={t('shopNewMenu')}>
        <Icon name="plus" size={22} strokeWidth={2.4} />
      </button>
      {open && (
        <>
          <div className="menu-backdrop" onClick={() => setOpen(false)} />
          <div className="sf-menu" role="menu">
            <button type="button" role="menuitem" onClick={go(onProduct)}>
              <span className="sf-menu-ic product"><Icon name="bag" size={20} strokeWidth={2} /></span>
              <span className="sf-menu-text"><strong>{t('newProduct')}</strong><em>{t('newProductSub')}</em></span>
            </button>
            <button type="button" role="menuitem" onClick={go(onStory)}>
              <span className="sf-menu-ic story"><Icon name="flame" size={20} /></span>
              <span className="sf-menu-text"><strong>{t('newStory')}</strong><em>{t('newStorySub')}</em></span>
            </button>
            <button type="button" role="menuitem" onClick={go(onSettings)}>
              <span className="sf-menu-ic settings"><Icon name="cog" size={20} strokeWidth={1.9} /></span>
              <span className="sf-menu-text"><strong>{t('shopSettings')}</strong><em>{t('shopSettingsSub')}</em></span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function Storefront({ slug, summary, openAccount }) {
  const { t, lang, account, hydrated, myUid, openChat, blockedSet, unblockPerson } = useStore()
  const [shop, setShop] = useState(null)
  const place = shop ? shopPlace(shop, lang, localize) : ''
  const [error, setError] = useState('')
  const [editor, setEditor] = useState(false)
  const [adding, setAdding] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [review, setReview] = useState(null)
  const [subs, setSubs] = useState(null)
  const [stories, setStories] = useState(null)
  const [viewer, setViewer] = useState(false)
  const [seenAll, setSeenAll] = useState(false)

  useEffect(() => {
    if (!hydrated) return
    let alive = true
    const key = `shop:${slug}:${myUid || ''}`
    const hit = cached(key)
    if (hit) { setShop(hit); setError('') }
    api('/api/shops/' + encodeURIComponent(slug), { account }).then((r) => {
      if (r.ok) remember(key, r.shop)
      if (!alive) return
      if (r.ok) { setShop(r.shop); setError('') }
      // Тармоқ узилса кешдаги саҳифа қолади; дўкон ўчирилган бўлса — хато кўрсатилади.
      else if (!hit || r.error === 'not_found') { setShop(null); setError(ERRORS[r.error] || 'shopLoadError') }
    })
    return () => { alive = false }
  }, [slug, hydrated, myUid]) // eslint-disable-line react-hooks/exhaustive-deps

  // Дўкон историялари: логотип атрофида ҳалқа; Telegram'дан ?story=1 билан келса — дарҳол очилади.
  const loadStories = async (id, auto) => {
    const r = await api('/api/stories?shop=' + id, { account })
    const group = (r.ok && r.shops?.[0]) || null
    setStories(group)
    if (group) {
      const seen = readSeen()
      setSeenAll(group.stories.every((s) => seen.has(s.id)))
      if (auto) setViewer(true)
    }
  }
  useEffect(() => {
    if (!shop?.id) return
    const params = new URLSearchParams(window.location.search)
    const auto = params.get('story') === '1'
    if (auto) {
      params.delete('story')
      const q = params.toString()
      window.history.replaceState(window.history.state, '', window.location.pathname + (q ? '?' + q : ''))
    }
    loadStories(shop.id, auto)
  }, [shop?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const removeStory = async (story) => {
    if (!window.confirm(t('storyDeleteAsk'))) return
    const r = await api('/api/stories?id=' + encodeURIComponent(story.id), { account, method: 'DELETE' })
    if (r.ok) { setViewer(false); loadStories(shop.id, false) }
  }

  const composer = useStoryComposer(() => { if (shop?.id) loadStories(shop.id, false) })
  const [cartOpen, setCartOpen] = useState(false)
  const cart = useCart(shop?.id)
  const owner = !!shop && !!myUid && shop.ownerKey === myUid
  const goods = useListings(shop ? { shop: shop.id, mine: owner } : null)

  if (error) return <div className="empty"><div className="empty-emoji"><CategoryTile name="shops" size={72} glyph={42} /></div><h3>{t(error)}</h3><Link className="btn btn-primary" href="/shops">{t('shopsTitle')}</Link></div>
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

  const logo = shop.logo ? <img loading="lazy" decoding="async" className="shop-logo big" src={shop.logo} alt="" /> : <span className="shop-logo big"><ShopGlyph category={shop.category} size={44} /></span>
  const stats = [
    { key: 'goods', n: goods.total, label: t('shopStatGoods') },
    { key: 'followers', n: subs ?? shop.subscribers, label: t('shopStatFollowers') },
    { key: 'likes', n: shop.likes || 0, label: t('shopStatLikes') },
  ]

  return (
    <section className="section">
      <div className="storefront sf-v16">
        <div className="sf-cover">
          {shop.banner ? <img loading="lazy" decoding="async" className="shop-banner" src={shop.banner} alt="" /> : <div className="shop-banner placeholder" />}
          <div className="sf-corner">
            <button type="button" className="sf-share" onClick={() => setSharing(true)} title={t('shopShare')}>
              <Icon name="share" size={17} strokeWidth={2.1} /> {t('shareShort')}
            </button>
            {mine && <PlusMenu onProduct={() => setAdding(true)} onStory={composer.pick} onSettings={() => setEditor(true)} />}
          </div>
        </div>
        <div className="storefront-body">
          {stories ? (
            <button type="button" className={'storefront-logo-ring' + (seenAll ? ' seen' : '') + (shop.verified ? ' gold' : '')} onClick={() => setViewer(true)} aria-label={t('shopStoriesOpen')} title={t('shopStoriesOpen')}>
              {logo}
            </button>
          ) : logo}
          <ShopName shop={shop} as="h1" />
          {shop.username && <UsernameChip username={shop.username} className="sf-uname" />}
          <p className="storefront-meta"><ShopGlyph category={shop.category} size={14} /> {t('shopCat_' + shop.category)}{shop.hours && <> · <Icon name="clock" size={14} /> {shop.hours}</>}</p>
          {(place || shop.address) && <p className="storefront-meta"><Icon name="pin" size={14} /> {[place, shop.address].filter(Boolean).join(' · ')}</p>}

          <div className="sf-stats">
            {stats.map((s) => (
              <span key={s.key} className={'sf-stat ' + s.key}>
                <b>{s.key === 'likes' && <Icon name="heart" size={15} strokeWidth={2.2} />}{compactNumber(s.n)}</b>
                <em>{s.label}</em>
              </span>
            ))}
          </div>

          {!mine && <div className="sf-follow"><FollowButton shop={shop} onCount={setSubs} onNeedLogin={openAccount} /></div>}
          {shop.description && <p className="sf-desc">{shop.description}</p>}
          <SocialLinks telegram={shop.telegram} instagram={shop.instagram} whatsapp={shop.whatsapp} size={40} className="storefront-socials" />
          {shop.hidden && <p className="form-error">{t('adminHidden')}</p>}

          {/* Харидор учун ёзиш/қўнғироқ; дўкон эгасида пастда тугма йўқ — ҳаммаси бурчакда. */}
          {!mine && (
            <div className="sf-actions">
              <button type="button" className="sf-btn primary" onClick={chat}><Icon name="chat" size={18} strokeWidth={2} /> {t('shopChat')}</button>
              {shop.phone && <a className="sf-btn call" href={'tel:' + shop.phone.replace(/[^\d+]/g, '')}><Icon name="phone" size={18} strokeWidth={2} /> {t('call')}</a>}
            </div>
          )}
          {!mine && (
            <div className="safety-row">
              <SafetyActions type="shop" id={shop.id} ownerUid={shop.ownerKey} ownerName={shop.name} variant="buttons" />
            </div>
          )}
        </div>
      </div>

      <h2 className="section-title sf-title"><Icon name="bag" size={20} strokeWidth={2} /> {t('shopGoods')} · {goods.total}</h2>
      <ListingResults result={goods} onOpenReviews={setReview} onCart={mine ? undefined : toCart} onNeedLogin={openAccount} empty={<p className="chat-note">{t('shopNoGoods')}</p>} />

      {mine && <ShopOrders shop={shop} />}

      {cart.count > 0 && !mine && (
        <button type="button" className="cart-bar" onClick={() => setCartOpen(true)}>
          <span>🛒 {cart.count} · {cartTotal(cart.items)}</span>
          <strong>📦 {t('cartOrderTg')}</strong>
        </button>
      )}
      {cartOpen && <CartModal shop={shop} cart={cart} onClose={() => setCartOpen(false)} />}
      {viewer && stories && (
        <StoryViewer
          groups={[stories]}
          start={0}
          myUid={myUid}
          onSeen={(id) => { rememberSeen(id); setSeenAll(stories.stories.every((s) => s.id === id || readSeen().has(s.id))) }}
          onDelete={owner ? removeStory : undefined}
          onClose={() => setViewer(false)}
          onNeedLogin={() => { setViewer(false); openAccount() }}
        />
      )}

      {hasPoint && (
        <div className="shop-map">
          <h2 className="section-title sf-title"><Icon name="pin" size={20} strokeWidth={2} /> {t('shopOnMap')}</h2>
          <ShopMap lat={shop.latitude} lng={shop.longitude} />
          {shop.landmark && <p className="ld-place">🧭 {t('lpLandmark')}: {shop.landmark}</p>}
          <Distance item={shop} ask />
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
      {sharing && <ShopShare shop={shop} onClose={() => setSharing(false)} />}
      {mine && composer.node}
      <AddListingModal open={adding} shop={shop} onClose={() => setAdding(false)} />
      <ReviewsModal open={!!review} listing={review} onClose={() => setReview(null)} />
    </section>
  )
}

export default function StorefrontView({ slug, summary }) {
  return <PageShell>{(p) => <Storefront slug={slug} summary={summary} {...p} />}</PageShell>
}
