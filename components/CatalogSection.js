'use client'
import { useStore } from '@/lib/store'
import { FUEL_TYPES, TRANSMISSIONS, fuelKey, transmissionKey } from '@/lib/categories'
import TypeIcon from './TypeIcon'
import { CAR_BRANDS } from '@/lib/cars'
import { useListings } from '@/lib/useListings'
import RegionSelect from './RegionSelect'
import AttrFields from './AttrFields'
import ListingResults from './ListingResults'
import SaveSearchButton from './SaveSearchButton'
import FilterSheet, { FilterBar, SheetGroup, PriceFields, SortChips, ToggleChips, useFilters } from './FilterSheet'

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
  const fl = useFilters(START)
  const { d, setD, setVal } = fl
  const isAuto = type === 'auto'
  const [title, sub, placeholder] = HEAD[type]

  const search = (f, attrs) => {
    const { favOnly, ...filters } = f
    return { ...filters, ...attrParams(attrs), type }
  }
  const { favOnly } = fl.f
  const result = useListings({ ...search(fl.f, fl.attrs), noshop: true, ...(favOnly ? { ids: (favorites || []).join(',') || '-' } : {}) })

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2 className="section-title"><TypeIcon type={type} size={34} /> {t(title)}</h2>
          <p className="section-sub">{t(sub)}</p>
        </div>
      </div>

      <FilterBar value={fl.f.q} onChange={fl.setQ} placeholder={t(placeholder)} active={fl.active} onOpen={fl.open} />

      <FilterSheet filters={fl} total={result.total}>
        <SheetGroup title={t('filterPlace')}>
          <div className="fsheet-two">
            <RegionSelect region={d.region} district={d.district} onChange={(region, district) => setD({ region, district })} />
          </div>
        </SheetGroup>
        {isAuto && (
          <SheetGroup title={t('catAuto')}>
            <div className="fsheet-two">
              <label className="field">
                <span className="field-label">{t('carBrandLabel')}</span>
                <select value={d.brand} onChange={(e) => setD({ brand: e.target.value, model: '' })}>
                  <option value="">{t('filterAll')}</option>
                  {Object.keys(CAR_BRANDS).map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field-label">{t('carModelLabel')}</span>
                <select value={d.model} onChange={setVal('model')} disabled={!d.brand}>
                  <option value="">{t('filterAll')}</option>
                  {(CAR_BRANDS[d.brand] || []).map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field-label">{t('carFuelLabel')}</span>
                <select value={d.fuel} onChange={setVal('fuel')}>
                  <option value="">{t('filterAll')}</option>
                  {FUEL_TYPES.map((x) => <option key={x} value={x}>{t(fuelKey(x))}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field-label">{t('carGearLabel')}</span>
                <select value={d.gear} onChange={setVal('gear')}>
                  <option value="">{t('filterAll')}</option>
                  {TRANSMISSIONS.map((x) => <option key={x} value={x}>{t(transmissionKey(x))}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field-label">{t('carYearMin')}</span>
                <input type="number" inputMode="numeric" value={d.yearMin} onChange={setVal('yearMin')} placeholder="2015" />
              </label>
              <label className="field">
                <span className="field-label">{t('carMileageMax')}</span>
                <input type="number" inputMode="numeric" min="0" value={d.mileageMax} onChange={setVal('mileageMax')} placeholder="100000" />
              </label>
            </div>
          </SheetGroup>
        )}
        <SheetGroup title={t('filterMore')}>
          <AttrFields type={type} value={fl.da} onChange={fl.setDA} filter />
        </SheetGroup>
        <SheetGroup title={t('priceLabel')}>
          <PriceFields filters={fl} />
        </SheetGroup>
        <SortChips filters={fl} />
        <SheetGroup>
          <ToggleChips filters={fl} keys={['urgent', 'favOnly']} />
        </SheetGroup>
        <SaveSearchButton params={search(d, fl.da)} onLogin={account ? undefined : () => onAdd(type)} />
      </FilterSheet>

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
