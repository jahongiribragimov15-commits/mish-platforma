'use client'
import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { FUEL_TYPES, TRANSMISSIONS, TYPE_ICON, carTitle, fuelKey, transmissionKey } from '@/lib/categories'
import ListingCard from './ListingCard'
import { usePaged, Pager } from './Pagination'
import RegionSelect from './RegionSelect'

const SORTS = [
  { key: 'new', label: 'sortNew' },
  { key: 'cheap', label: 'sortCheap' },
  { key: 'expensive', label: 'sortExpensive' },
]

const HEAD = {
  market: ['catMarket', 'catMarketSub', 'searchMarket'],
  auto: ['catAuto', 'catAutoSub', 'searchAuto'],
  build: ['catBuild', 'catBuildSub', 'searchBuild'],
}

// «Миш Маркет», «Авто савдо» ва «Қурилиш ва жиҳозлар» бўлимлари.
export default function CatalogSection({ type, onAdd, onOpenReviews }) {
  const { t, listings, favorites } = useStore()
  const [q, setQ] = useState('')
  const [region, setRegion] = useState('')
  const [district, setDistrict] = useState('')
  const [urgentOnly, setUrgentOnly] = useState(false)
  const [favOnly, setFavOnly] = useState(false)
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [sort, setSort] = useState('new')
  const [fuel, setFuel] = useState('')
  const [gear, setGear] = useState('')
  const [yearMin, setYearMin] = useState('')
  const [mileageMax, setMileageMax] = useState('')
  const isAuto = type === 'auto'
  const [title, sub, placeholder] = HEAD[type]

  const items = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return listings
      .filter((l) => l.type === type)
      .filter((l) => (region ? l.region === region : true))
      .filter((l) => (district ? l.district === district : true))
      .filter((l) => (urgentOnly ? l.urgent : true))
      .filter((l) => (favOnly ? (favorites || []).includes(l.id) : true))
      .filter((l) => (priceMin ? Number(l.price) >= Number(priceMin) : true))
      .filter((l) => (priceMax ? Number(l.price) <= Number(priceMax) : true))
      .filter((l) => (isAuto && fuel ? l.carFuel === fuel : true))
      .filter((l) => (isAuto && gear ? l.carTransmission === gear : true))
      .filter((l) => (isAuto && yearMin ? Number(l.carYear) >= Number(yearMin) : true))
      .filter((l) => (isAuto && mileageMax ? l.carMileage !== '' && Number(l.carMileage) <= Number(mileageMax) : true))
      .filter((l) => {
        if (!ql) return true
        return [l.profession, carTitle(l), l.desc, l.name, l.region, l.district]
          .some((v) => String(v || '').toLowerCase().includes(ql))
      })
      .sort((a, b) => {
        if (sort === 'cheap') return (a.price || 0) - (b.price || 0)
        if (sort === 'expensive') return (b.price || 0) - (a.price || 0)
        if (a.urgent !== b.urgent) return a.urgent ? -1 : 1
        return (b.createdAt || 0) - (a.createdAt || 0)
      })
  }, [listings, type, q, region, district, urgentOnly, favOnly, favorites, priceMin, priceMax, sort, isAuto, fuel, gear, yearMin, mileageMax])

  const paged = usePaged(items, JSON.stringify([type, q, region, district, urgentOnly, favOnly, priceMin, priceMax, sort, fuel, gear, yearMin, mileageMax]))

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2 className="section-title">{TYPE_ICON[type]} {t(title)}</h2>
          <p className="section-sub">{t(sub)}</p>
        </div>
      </div>

      <div className="filters card-soft">
        <div className="filter-row">
          <label className="field search-field">
            <span className="field-label">🔍 {t('search')}</span>
            <input type="search" value={q} placeholder={t(placeholder)} onChange={(e) => setQ(e.target.value)} />
          </label>
          <RegionSelect region={region} district={district} onChange={(r, d) => { setRegion(r); setDistrict(d) }} />
        </div>
        {isAuto && (
          <div className="filter-row">
            <label className="field">
              <span className="field-label">{t('carFuelLabel')}</span>
              <select value={fuel} onChange={(e) => setFuel(e.target.value)}>
                <option value="">{t('filterAll')}</option>
                {FUEL_TYPES.map((f) => <option key={f} value={f}>{t(fuelKey(f))}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">{t('carGearLabel')}</span>
              <select value={gear} onChange={(e) => setGear(e.target.value)}>
                <option value="">{t('filterAll')}</option>
                {TRANSMISSIONS.map((v) => <option key={v} value={v}>{t(transmissionKey(v))}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">{t('carYearMin')}</span>
              <input type="number" value={yearMin} onChange={(e) => setYearMin(e.target.value)} placeholder="2015" />
            </label>
            <label className="field">
              <span className="field-label">{t('carMileageMax')}</span>
              <input type="number" min="0" value={mileageMax} onChange={(e) => setMileageMax(e.target.value)} placeholder="100000" />
            </label>
          </div>
        )}
        <div className="filter-row price-row">
          <label className="field">
            <span className="field-label">{t('priceMin')}</span>
            <input type="number" min="0" value={priceMin} onChange={(e) => setPriceMin(e.target.value)} placeholder="0" />
          </label>
          <label className="field">
            <span className="field-label">{t('priceMax')}</span>
            <input type="number" min="0" value={priceMax} onChange={(e) => setPriceMax(e.target.value)} />
          </label>
          <div className="sort-wrap">
            <span className="field-label">⇅ {t('sortLabel')}</span>
            <div className="sort-chips">
              {SORTS.map((s) => (
                <button key={s.key} className={'chip chip-sort' + (sort === s.key ? ' on' : '')} onClick={() => setSort(s.key)}>
                  {t(s.label)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="filter-row chips-row">
          <button className={'chip chip-urgent' + (urgentOnly ? ' on' : '')} onClick={() => setUrgentOnly((v) => !v)}>🔥 {t('urgentOnly')}</button>
          <button className={'chip chip-fav' + (favOnly ? ' on' : '')} onClick={() => setFavOnly((v) => !v)}>❤️ {t('favoritesOnly')}</button>
          <span className="count-note">{items.length} {t('resultsCount')}</span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty">
          <div className="empty-emoji">{TYPE_ICON[type]}</div>
          <h3>{t('noResults')}</h3>
          <p>{t('tryOtherFilter')}</p>
          <button className="btn btn-primary" onClick={() => onAdd(type)}>+ {t('postNow')}</button>
        </div>
      ) : (
        <div className="grid">
          {paged.shown.map((l) => <ListingCard key={l.id} listing={l} onOpenReviews={onOpenReviews} />)}
        </div>
      )}
      <Pager page={paged.page} pages={paged.pages} onPage={paged.setPage} />
    </section>
  )
}
