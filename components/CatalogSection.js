'use client'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import { FUEL_TYPES, TRANSMISSIONS, fuelKey, transmissionKey } from '@/lib/categories'
import TypeIcon from './TypeIcon'
import { CAR_BRANDS } from '@/lib/cars'
import { useListings } from '@/lib/useListings'
import RegionSelect from './RegionSelect'
import AttrFields from './AttrFields'
import ListingResults from './ListingResults'
import SaveSearchButton from './SaveSearchButton'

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

const START = { q: '', region: '', district: '', urgent: false, favOnly: false, priceMin: '', priceMax: '', sort: 'new', brand: '', model: '', fuel: '', gear: '', yearMin: '', mileageMax: '' }

export const attrParams = (attrs) => Object.fromEntries(Object.entries(attrs).map(([k, v]) => ['a_' + k, v]))

// «Miş Market», «Авто савдо» ва «Қурилиш ва жиҳозлар» бўлимлари.
export default function CatalogSection({ type, onAdd, onOpenReviews }) {
  const { t, favorites, account } = useStore()
  const [f, setF] = useState(START)
  const [attrs, setAttrs] = useState({})
  const isAuto = type === 'auto'
  const [title, sub, placeholder] = HEAD[type]
  const set = (key) => (e) => setF((v) => ({ ...v, [key]: e.target.value }))
  const toggle = (key) => () => setF((v) => ({ ...v, [key]: !v[key] }))

  const { favOnly, ...filters } = f
  const result = useListings({ ...filters, ...attrParams(attrs), type, noshop: true, ...(favOnly ? { ids: (favorites || []).join(',') || '-' } : {}) })

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2 className="section-title"><TypeIcon type={type} size={34} /> {t(title)}</h2>
          <p className="section-sub">{t(sub)}</p>
        </div>
      </div>

      <div className="filters card-soft">
        <div className="filter-row">
          <label className="field search-field">
            <span className="field-label">🔍 {t('search')}</span>
            <input type="search" value={f.q} placeholder={t(placeholder)} onChange={set('q')} />
          </label>
          <RegionSelect region={f.region} district={f.district} onChange={(region, district) => setF((v) => ({ ...v, region, district }))} />
        </div>
        {isAuto && (
          <div className="filter-row">
            <label className="field">
              <span className="field-label">{t('carBrandLabel')}</span>
              <select value={f.brand} onChange={(e) => setF((v) => ({ ...v, brand: e.target.value, model: '' }))}>
                <option value="">{t('filterAll')}</option>
                {Object.keys(CAR_BRANDS).map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">{t('carModelLabel')}</span>
              <select value={f.model} onChange={set('model')} disabled={!f.brand}>
                <option value="">{t('filterAll')}</option>
                {(CAR_BRANDS[f.brand] || []).map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">{t('carFuelLabel')}</span>
              <select value={f.fuel} onChange={set('fuel')}>
                <option value="">{t('filterAll')}</option>
                {FUEL_TYPES.map((x) => <option key={x} value={x}>{t(fuelKey(x))}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">{t('carGearLabel')}</span>
              <select value={f.gear} onChange={set('gear')}>
                <option value="">{t('filterAll')}</option>
                {TRANSMISSIONS.map((x) => <option key={x} value={x}>{t(transmissionKey(x))}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">{t('carYearMin')}</span>
              <input type="number" value={f.yearMin} onChange={set('yearMin')} placeholder="2015" />
            </label>
            <label className="field">
              <span className="field-label">{t('carMileageMax')}</span>
              <input type="number" min="0" value={f.mileageMax} onChange={set('mileageMax')} placeholder="100000" />
            </label>
          </div>
        )}
        <AttrFields type={type} value={attrs} onChange={setAttrs} filter />
        <div className="filter-row price-row">
          <label className="field">
            <span className="field-label">{t('priceMin')}</span>
            <input type="number" min="0" value={f.priceMin} onChange={set('priceMin')} placeholder="0" />
          </label>
          <label className="field">
            <span className="field-label">{t('priceMax')}</span>
            <input type="number" min="0" value={f.priceMax} onChange={set('priceMax')} />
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
          <button type="button" className={'chip chip-urgent' + (f.urgent ? ' on' : '')} onClick={toggle('urgent')}>🔥 {t('urgentOnly')}</button>
          <button type="button" className={'chip chip-fav' + (favOnly ? ' on' : '')} onClick={toggle('favOnly')}>❤️ {t('favoritesOnly')}</button>
          <span className="count-note">{result.total} {t('resultsCount')}</span>
        </div>
      </div>

      <SaveSearchButton params={{ ...filters, ...attrParams(attrs), type }} onLogin={account ? undefined : () => onAdd(type)} />

      <ListingResults
        result={result}
        onOpenReviews={onOpenReviews}
        empty={(
          <div className="empty">
            <div className="empty-emoji"><TypeIcon type={type} size={72} /></div>
            <h3>{t('noResults')}</h3>
            <p>{t('tryOtherFilter')}</p>
            <button className="btn btn-primary" onClick={() => onAdd(type)}>+ {t('postNow')}</button>
          </div>
        )}
      />
    </section>
  )
}
