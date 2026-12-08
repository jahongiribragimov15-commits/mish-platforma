'use client'
import { useStore } from '@/lib/store'
import { useListings } from '@/lib/useListings'
import { SERVICE_KINDS } from '@/lib/services'
import RegionSelect from './RegionSelect'
import AttrFields from './AttrFields'
import ListingResults from './ListingResults'
import SaveSearchButton from './SaveSearchButton'
import TypeIcon from './TypeIcon'
import ServiceTile from './ServiceGlyph'
import Icon from './Icon'
import { attrParams } from './CatalogSection'
import FilterSheet, { FilterBar, SheetGroup, PriceFields, SortChips, ToggleChips, useFilters } from './FilterSheet'

const START = { q: '', region: '', district: '', urgent: false, favOnly: false, priceMin: '', priceMax: '', sort: 'new' }

// «MIŞ Servis»: уйга/жойга чақириладиган хизматлар.
export default function ServiceSection({ onAdd, onOpenReviews }) {
  const { t, lang, account, favorites, serviceKind, setServiceKind } = useStore()
  const fl = useFilters(START)
  const { d, setD } = fl

  const search = (f, attrs) => {
    const { favOnly, ...filters } = f
    return { ...filters, ...attrParams(attrs), type: 'service', ...(serviceKind ? { a_kind: serviceKind } : {}) }
  }
  const { favOnly } = fl.f
  const result = useListings({ ...search(fl.f, fl.attrs), noshop: true, ...(favOnly ? { ids: (favorites || []).join(',') || '-' } : {}) })

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2 className="section-title"><TypeIcon type="service" size={34} /> {t('catService')}</h2>
          <p className="section-sub">{t('catServiceSub')}</p>
        </div>
      </div>

      <FilterBar value={fl.f.q} onChange={fl.setQ} placeholder={t('searchService')} active={fl.active} onOpen={fl.open} />

      {/* 12 хизмат тури ҳаммаси кўриниб турадиган ихчам тўр; иккинчи марта босилса фильтр олинади. */}
      <div className="svc-kinds" role="group" aria-label={t('serviceKindLabel')}>
        {SERVICE_KINDS.map((k) => (
          <button key={k.key} type="button" className={'svc-kind' + (serviceKind === k.key ? ' on' : '')} aria-pressed={serviceKind === k.key} onClick={() => setServiceKind(serviceKind === k.key ? '' : k.key)}>
            <ServiceTile kind={k.key} size={36} />
            <span>{k.label[lang]}</span>
          </button>
        ))}
      </div>
      {serviceKind && (
        <button type="button" className="svc-clear" onClick={() => setServiceKind('')}>
          <Icon name="close" size={15} strokeWidth={2.2} /> {t('filterAll')}
        </button>
      )}

      <FilterSheet filters={fl} total={result.total}>
        <SheetGroup title={t('filterPlace')}>
          <div className="fsheet-two">
            <RegionSelect region={d.region} district={d.district} onChange={(region, district) => setD({ region, district })} />
          </div>
        </SheetGroup>
        <SheetGroup title={t('priceLabel')}>
          <PriceFields filters={fl} />
        </SheetGroup>
        <SortChips filters={fl} />
        <SheetGroup>
          <ToggleChips filters={fl} keys={['urgent', 'favOnly']} />
          <AttrFields type="service" value={fl.da} onChange={fl.setDA} filter />
        </SheetGroup>
        <SaveSearchButton params={search(d, fl.da)} onLogin={account ? undefined : () => onAdd('service')} />
      </FilterSheet>

      <ListingResults
        result={result}
        onOpenReviews={onOpenReviews}
        empty={(
          <div className="empty">
            <div className="empty-emoji"><TypeIcon type="service" size={72} /></div>
            <h3>{t('noResults')}</h3>
            <p>{t('serviceEmptyHint')}</p>
            <button type="button" className="btn btn-primary" onClick={() => onAdd('service')}><Icon name="plus" size={16} strokeWidth={2.4} /> {t('servicePost')}</button>
          </div>
        )}
      />
    </section>
  )
}
