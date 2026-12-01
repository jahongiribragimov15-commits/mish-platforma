'use client'
import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import ListingCard from './ListingCard'
import RegionSelect from './RegionSelect'

export default function HouseSection({ onAdd, onOpenReviews }) {
  const { t, listings, getRating } = useStore()
  const [q, setQ] = useState('')
  const [region, setRegion] = useState('')
  const [district, setDistrict] = useState('')
  const [rentType, setRentType] = useState('')
  const [urgentOnly, setUrgentOnly] = useState(false)

  const items = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return listings
      .filter((l) => l.type === 'house')
      .filter((l) => (rentType ? l.rentType === rentType : true))
      .filter((l) => (region ? l.region === region : true))
      .filter((l) => (district ? l.district === district : true))
      .filter((l) => (urgentOnly ? l.urgent : true))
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
        if (a.urgent !== b.urgent) return a.urgent ? -1 : 1
        const ra = getRating(a.id).avg
        const rb = getRating(b.id).avg
        if (rb !== ra) return rb - ra
        return (b.createdAt || 0) - (a.createdAt || 0)
      })
  }, [listings, q, region, district, rentType, urgentOnly, getRating])

  const chips = [
    { key: '', label: t('filterAll') },
    { key: 'daily', label: t('filterDaily') },
    { key: 'monthly', label: t('filterMonthly') },
    { key: 'sale', label: t('filterSale') },
  ]

  return (
    <section className="section accent-house">
      <div className="section-head">
        <div>
          <h2 className="section-title">{t('tabHouse')}</h2>
          <p className="section-sub">{t('tabHouseSub')}</p>
        </div>
        <button className="btn btn-primary btn-house" onClick={() => onAdd('house')}>
          + {t('postNow')}
        </button>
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
          <RegionSelect region={region} district={district} onChange={(r, d) => { setRegion(r); setDistrict(d) }} />
        </div>
        <div className="filter-row chips-row">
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
          <span className="count-note">{items.length} {t('resultsCount')}</span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty">
          <div className="empty-emoji">🏠</div>
          <h3>{t('noResults')}</h3>
          <p>{t('tryOtherFilter')}</p>
          <button className="btn btn-primary btn-house" onClick={() => onAdd('house')}>+ {t('postNow')}</button>
        </div>
      ) : (
        <div className="grid">
          {items.map((l) => (
            <ListingCard key={l.id} listing={l} onOpenReviews={onOpenReviews} />
          ))}
        </div>
      )}
    </section>
  )
}
