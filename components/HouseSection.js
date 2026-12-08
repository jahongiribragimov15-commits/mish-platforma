'use client'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import { useListings } from '@/lib/useListings'
import RegionSelect from './RegionSelect'
import AttrFields from './AttrFields'
import ListingResults from './ListingResults'
import SaveSearchButton from './SaveSearchButton'
import HousesMap from './HousesMap'
import TypeIcon from './TypeIcon'
import Icon from './Icon'
import { attrParams } from './CatalogSection'
import FilterSheet, { FilterBar, SheetGroup, PriceFields, SortChips, ToggleChips, useFilters } from './FilterSheet'

const START = { q: '', region: '', district: '', urgent: false, favOnly: false, nearMe: false, priceMin: '', priceMax: '', roomsMin: '', areaMin: '', sort: 'new' }

export default function HouseSection({ onAdd, onOpenReviews }) {
  const { t, account, favorites, myRegion, setMyRegion, houseRent: rentType, setHouseRent: setRentType } = useStore()
  const [mapView, setMapView] = useState(false)
  const fl = useFilters(START)
  const { d, setD, setVal } = fl

  // Қидирув параметрлари (рўйхат, харита ва «Обуна бўлиш» учун бир хил).
  const search = (f, attrs) => {
    const { favOnly, nearMe, ...filters } = f
    const region = myRegion || f.region
    return {
      ...filters,
      ...attrParams(attrs),
      type: 'house',
      noshop: true,
      rent: rentType,
      ...(nearMe && region ? { region } : {}),
      ...(favOnly ? { ids: (favorites || []).join(',') || '-' } : {}),
    }
  }
  const params = search(fl.f, fl.attrs)
  const result = useListings(params)

  const apply = () => {
    if (fl.d.region) setMyRegion(fl.d.region)
    fl.apply()
  }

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

      <FilterBar value={fl.f.q} onChange={fl.setQ} placeholder={t('searchHouse')} active={fl.active} onOpen={fl.open}>
        <button type="button" className="fbar-btn icon" onClick={() => setMapView(true)} title={t('showOnMap')} aria-label={t('showOnMap')}>
          <Icon name="pin" size={18} strokeWidth={2} />
        </button>
      </FilterBar>

      <div className="chip-scroll no-scrollbar">
        {chips.map((c) => (
          <button key={c.key || 'all'} type="button" className={'cat-chip' + (rentType === c.key ? ' on' : '')} aria-pressed={rentType === c.key} onClick={() => setRentType(c.key)}>
            {c.label}
          </button>
        ))}
      </div>

      {mapView && <HousesMap params={params} onClose={() => setMapView(false)} />}

      <FilterSheet filters={{ ...fl, apply }} total={result.total}>
        <SheetGroup title={t('filterPlace')}>
          <div className="fsheet-two">
            <RegionSelect region={d.region} district={d.district} onChange={(region, district) => setD({ region, district })} />
          </div>
        </SheetGroup>
        <SheetGroup title={t('tabHouse')}>
          <div className="fsheet-two">
            <label className="field">
              <span className="field-label">{t('roomsMin')}</span>
              <select value={d.roomsMin} onChange={setVal('roomsMin')}>
                <option value="">{t('filterAll')}</option>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">{t('areaMin')}</span>
              <input type="number" inputMode="numeric" min="0" value={d.areaMin} onChange={setVal('areaMin')} placeholder="40" />
            </label>
          </div>
          <AttrFields type="house" value={fl.da} onChange={fl.setDA} filter />
        </SheetGroup>
        <SheetGroup title={t('priceLabel')}>
          <PriceFields filters={fl} />
        </SheetGroup>
        <SortChips filters={fl} />
        <SheetGroup>
          <ToggleChips filters={fl} keys={['nearMe', 'urgent', 'favOnly']} nearHint={!myRegion && !d.region} />
        </SheetGroup>
        <SaveSearchButton params={search(d, fl.da)} onLogin={account ? undefined : () => onAdd('house')} />
      </FilterSheet>

      <ListingResults
        result={result}
        onOpenReviews={onOpenReviews}
        empty={(
          <div className="empty">
            <div className="empty-emoji"><TypeIcon type="house" size={72} /></div>
            <h3>{t('noResults')}</h3>
            <p>{t('tryOtherFilter')}</p>
            <button className="btn btn-primary btn-house" onClick={() => onAdd('house')}>+ {t('postNow')}</button>
          </div>
        )}
      />
    </section>
  )
}
