'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { useListings } from '@/lib/useListings'
import ShopCard from './ShopCard'
import ListingResults from './ListingResults'
import ReviewsModal from './ReviewsModal'
import SaveSearchButton from './SaveSearchButton'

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
      <input type="search" value={text} maxLength={60} placeholder={'🔍 ' + t('globalSearch')} onChange={(e) => setText(e.target.value)} />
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
