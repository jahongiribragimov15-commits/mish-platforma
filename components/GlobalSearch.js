'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { useListings } from '@/lib/useListings'
import ShopCard from './ShopCard'
import ListingResults from './ListingResults'
import ReviewsModal from './ReviewsModal'
import SaveSearchButton from './SaveSearchButton'
import Icon from './Icon'

// Бош саҳифадаги умумий қидирув: дўконлар ва барча эълонлар (тасдиқ белгиси билан).
export default function GlobalSearch() {
  const { t } = useStore()
  const [text, setText] = useState('')
  const [shops, setShops] = useState([])
  const [review, setReview] = useState(null)
  const q = text.trim()
  const active = q.length >= 2
  const result = useListings(active ? { q } : null)

  useEffect(() => {
    if (!active) { setShops([]); return }
    let alive = true
    const timer = setTimeout(async () => {
      const r = await api('/api/shops?q=' + encodeURIComponent(q))
      if (alive) setShops(r.ok ? r.shops : [])
    }, 350)
    return () => { alive = false; clearTimeout(timer) }
  }, [q, active])

  return (
    <div className="global-search">
      {/* v1.2.1: эмодзи ўрнига вектор иконка (тилларанг «Спорткар» ҳошия ичида). */}
      <label className="global-search-box">
        <Icon name="search" size={20} strokeWidth={2.1} className="global-search-ic" />
        <input type="search" value={text} maxLength={60} placeholder={t('globalSearch')} aria-label={t('globalSearch')} enterKeyHint="search" onChange={(e) => setText(e.target.value)} />
        {text && <button type="button" className="global-search-clear" onClick={() => setText('')} aria-label={t('close')}><Icon name="close" size={15} strokeWidth={2.3} /></button>}
      </label>
      {active && (
        <div className="global-results">
          {shops.length > 0 && (
            <>
              <h3>{t('searchShopsTitle')}</h3>
              <div className="shop-grid">{shops.map((s) => <ShopCard key={s.id} shop={s} />)}</div>
            </>
          )}
          <h3>📋 {t('searchListingsTitle')} · {result.total}</h3>
          <SaveSearchButton params={{ q }} />
          <ListingResults result={result} onOpenReviews={setReview} />
        </div>
      )}
      <ReviewsModal open={!!review} listing={review} onClose={() => setReview(null)} />
    </div>
  )
}
