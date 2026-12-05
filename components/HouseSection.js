'use client'
import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import ListingCard from './ListingCard'
import { usePaged, Pager } from './Pagination'
import RegionSelect from './RegionSelect'
import HousesMap from './HousesMap'

const SORTS = [
  { key: 'new', label: 'sortNew' },
  { key: 'cheap', label: 'sortCheap' },
  { key: 'expensive', label: 'sortExpensive' },
]

export default function HouseSection({ onAdd, onOpenReviews }) {
  const { t, listings, getRating, favorites, myRegion, setMyRegion, houseRent: rentType, setHouseRent: setRentType } = useStore()
  const [mapView, setMapView] = useState(false)
  const [q, setQ] = useState('')
  const [region, setRegion] = useState('')
  const [district, setDistrict] = useState('')
  const [urgentOnly, setUrgentOnly] = useState(false)
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [sort, setSort] = useState('new')
  const [favOnly, setFavOnly] = useState(false)
  const [nearMe, setNearMe] = useState(false)

  const activeRegion = myRegion || region

  const items = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return listings
      .filter((l) => l.type === 'house')
      .filter((l) => {
        if (!rentType) return true
        if (rentType === 'rent') return l.rentType === 'daily' || l.rentType === 'monthly'
        return l.rentType === rentType
      })
      .filter((l) => (region ? l.region === region : true))
      .filter((l) => (district ? l.district === district : true))
      .filter((l) => (nearMe && activeRegion ? l.region === activeRegion : true))
      .filter((l) => (urgentOnly ? l.urgent : true))
      .filter((l) => (favOnly ? (favorites || []).includes(l.id) : true))
      .filter((l) => (priceMin ? Number(l.price) >= Number(priceMin) : true))
      .filter((l) => (priceMax ? Number(l.price) <= Number(priceMax) : true))
      .filter((l) => {
        if (!ql) return true
        return (
          (l.desc || '').toLowerCase().includes(ql) ||
          (l.district || '').toLowerCase().includes(ql) ||
          (l.region || '').toLowerCase().includes(ql) ||
          (l.name || '').toLowerCase().includes(ql)
        )
      })
      .sort((a, b) => {
        if (sort === 'cheap') return (a.price || 0) - (b.price || 0)
        if (sort === 'expensive') return (b.price || 0) - (a.price || 0)
        if (a.urgent !== b.urgent) return a.urgent ? -1 : 1
        const ra = getRating(a.id).avg
        const rb = getRating(b.id).avg
        if (rb !== ra) return rb - ra
        return (b.createdAt || 0) - (a.createdAt || 0)
      })
  }, [listings, q, region, district, rentType, urgentOnly, favOnly, priceMin, priceMax, sort, favorites, getRating, nearMe, activeRegion])

  const chips = [
    { key: '', label: t('filterAll') },
    { key: 'rent', label: t('filterRent') },
    { key: 'daily', label: t('filterDaily') },
    { key: 'monthly', label: t('filterMonthly') },
    { key: 'sale', label: t('filterSale') },
  ]

  const paged = usePaged(items, JSON.stringify([q, region, district, rentType, urgentOnly, favOnly, priceMin, priceMax, sort, nearMe]))

  return (
    <section className="accent-house">
      <div className="section-head">
        <div>
          <h2 className="section-title">{t('tabHouse')}</h2>
          <p className="section-sub">{t('tabHouseSub')}</p>
        </div>
      </div>

      <div className="filters card-soft">
        <div className="filter-row">
          <label className="field search-field">
            <span className="field-label">🔍 {t('search')}</span>
            <input
              type="search"
              value={q}
              placeholder={t('searchHouse')}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <RegionSelect region={region} district={district} onChange={(r, d) => { setRegion(r); setDistrict(d); if (r) setMyRegion(r) }} />
        </div>
        <div className="filter-row price-row">
          <label className="field">
            <span className="field-label">{t('priceMin')}</span>
            <input type="number" min="0" value={priceMin} onChange={(e) => setPriceMin(e.target.value)} placeholder="0" />
          </label>
          <label className="field">
            <span className="field-label">{t('priceMax')}</span>
            <input type="number" min="0" value={priceMax} onChange={(e) => setPriceMax(e.target.value)} placeholder="10000000" />
          </label>
          <div className="sort-wrap">
            <span className="field-label">⇅ {t('sortLabel')}</span>
            <div className="sort-chips">
              {SORTS.map((s) => (
                <button
                  key={s.key}
                  className={'chip chip-sort' + (sort === s.key ? ' on' : '')}
                  onClick={() => setSort(s.key)}
                >
                  {t(s.label)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="filter-row chips-row">
          <button
            className={'chip chip-near' + (nearMe ? ' on' : '')}
            onClick={() => setNearMe((v) => !v)}
            title={!activeRegion ? t('nearMeHint') : ''}
          >
            📍 {t('nearMe')}
          </button>
          {nearMe && !activeRegion && <span className="near-hint">{t('nearMeHint')}</span>}
          {chips.map((c) => (
            <button
              key={c.key || 'all'}
              className={'chip chip-house' + (rentType === c.key ? ' on' : '')}
              onClick={() => setRentType(c.key)}
            >
              {c.label}
            </button>
          ))}
          <button
            className={'chip chip-urgent' + (urgentOnly ? ' on' : '')}
            onClick={() => setUrgentOnly((v) => !v)}
          >
            🔥 {t('urgentOnly')}
          </button>
          <button
            className={'chip chip-fav' + (favOnly ? ' on' : '')}
            onClick={() => setFavOnly((v) => !v)}
          >
            ❤️ {t('favoritesOnly')}
          </button>
          <span className="count-note">{items.length} {t('resultsCount')}</span>
        </div>
      </div>

      <button type="button" className="btn btn-map-all" onClick={() => setMapView(true)}>{t('showOnMap')} 🗺️</button>
      {mapView && <HousesMap items={items} onClose={() => setMapView(false)} />}

      {items.length === 0 ? (
        <div className="empty">
          <div className="empty-emoji">🏠</div>
          <h3>{t('noResults')}</h3>
          <p>{t('tryOtherFilter')}</p>
          <button className="btn btn-primary btn-house" onClick={() => onAdd('house')}>+ {t('postNow')}</button>
        </div>
      ) : (
        <div className="grid">
          {paged.shown.map((l) => (
            <ListingCard key={l.id} listing={l} onOpenReviews={onOpenReviews} />
          ))}
        </div>
      )}
      <Pager page={paged.page} pages={paged.pages} onPage={paged.setPage} />
    </section>
  )
}
