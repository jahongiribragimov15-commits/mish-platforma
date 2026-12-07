'use client'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import { useListings } from '@/lib/useListings'
import RegionSelect from './RegionSelect'
import AttrFields from './AttrFields'
import ListingResults from './ListingResults'
import SaveSearchButton from './SaveSearchButton'
import HousesMap from './HousesMap'
import { attrParams } from './CatalogSection'

const SORTS = [
  { key: 'new', label: 'sortNew' },
  { key: 'cheap', label: 'sortCheap' },
  { key: 'expensive', label: 'sortExpensive' },
]

const START = { q: '', region: '', district: '', urgent: false, favOnly: false, nearMe: false, priceMin: '', priceMax: '', roomsMin: '', areaMin: '', sort: 'new' }

export default function HouseSection({ onAdd, onOpenReviews }) {
  const { t, account, favorites, myRegion, setMyRegion, houseRent: rentType, setHouseRent: setRentType } = useStore()
  const [mapView, setMapView] = useState(false)
  const [f, setF] = useState(START)
  const [attrs, setAttrs] = useState({})
  const set = (key) => (e) => setF((v) => ({ ...v, [key]: e.target.value }))
  const toggle = (key) => () => setF((v) => ({ ...v, [key]: !v[key] }))
  const activeRegion = myRegion || f.region

  const { favOnly, nearMe, ...filters } = f
  const params = {
    ...filters,
    ...attrParams(attrs),
    type: 'house',
    noshop: true,
    rent: rentType,
    ...(nearMe && activeRegion ? { region: activeRegion } : {}),
    ...(favOnly ? { ids: (favorites || []).join(',') || '-' } : {}),
  }
  const result = useListings(params)

  const chips = [
    { key: '', label: t('filterAll') },
    { key: 'rent', label: t('filterRent') },
    { key: 'daily', label: t('filterDaily') },
    { key: 'monthly', label: t('filterMonthly') },
    { key: 'sale', label: t('filterSale') },
  ]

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
            <input type="search" value={f.q} placeholder={t('searchHouse')} onChange={set('q')} />
          </label>
          <RegionSelect region={f.region} district={f.district} onChange={(region, district) => { setF((v) => ({ ...v, region, district })); if (region) setMyRegion(region) }} />
        </div>
        <div className="filter-row">
          <label className="field">
            <span className="field-label">{t('roomsMin')}</span>
            <select value={f.roomsMin} onChange={set('roomsMin')}>
              <option value="">{t('filterAll')}</option>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('areaMin')}</span>
            <input type="number" min="0" value={f.areaMin} onChange={set('areaMin')} placeholder="40" />
          </label>
        </div>
        <AttrFields type="house" value={attrs} onChange={setAttrs} filter />
        <div className="filter-row price-row">
          <label className="field">
            <span className="field-label">{t('priceMin')}</span>
            <input type="number" min="0" value={f.priceMin} onChange={set('priceMin')} placeholder="0" />
          </label>
          <label className="field">
            <span className="field-label">{t('priceMax')}</span>
            <input type="number" min="0" value={f.priceMax} onChange={set('priceMax')} placeholder="10000000" />
          </label>
          <div className="sort-wrap">
            <span className="field-label">⇅ {t('sortLabel')}</span>
            <div className="sort-chips">
              {SORTS.map((s) => (
                <button key={s.key} type="button" className={'chip chip-sort' + (f.sort === s.key ? ' on' : '')} onClick={() => setF((v) => ({ ...v, sort: s.key }))}>
                  {t(s.label)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="filter-row chips-row">
          <button type="button" className={'chip chip-near' + (nearMe ? ' on' : '')} onClick={toggle('nearMe')} title={!activeRegion ? t('nearMeHint') : ''}>📍 {t('nearMe')}</button>
          {nearMe && !activeRegion && <span className="near-hint">{t('nearMeHint')}</span>}
          {chips.map((c) => (
            <button key={c.key || 'all'} type="button" className={'chip chip-house' + (rentType === c.key ? ' on' : '')} onClick={() => setRentType(c.key)}>
              {c.label}
            </button>
          ))}
          <button type="button" className={'chip chip-urgent' + (f.urgent ? ' on' : '')} onClick={toggle('urgent')}>🔥 {t('urgentOnly')}</button>
          <button type="button" className={'chip chip-fav' + (favOnly ? ' on' : '')} onClick={toggle('favOnly')}>❤️ {t('favoritesOnly')}</button>
          <span className="count-note">{result.total} {t('resultsCount')}</span>
        </div>
      </div>

      <button type="button" className="btn btn-map-all" onClick={() => setMapView(true)}>{t('showOnMap')} 🗺️</button>
      {mapView && <HousesMap params={params} onClose={() => setMapView(false)} />}

      <SaveSearchButton params={params} onLogin={account ? undefined : () => onAdd('house')} />

      <ListingResults
        result={result}
        onOpenReviews={onOpenReviews}
        empty={(
          <div className="empty">
            <div className="empty-emoji">🏠</div>
            <h3>{t('noResults')}</h3>
            <p>{t('tryOtherFilter')}</p>
            <button className="btn btn-primary btn-house" onClick={() => onAdd('house')}>+ {t('postNow')}</button>
          </div>
        )}
      />
    </section>
  )
}
