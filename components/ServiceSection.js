'use client'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import { useListings } from '@/lib/useListings'
import { SERVICE_KINDS } from '@/lib/services'
import RegionSelect from './RegionSelect'
import ListingResults from './ListingResults'
import SaveSearchButton from './SaveSearchButton'
import TypeIcon from './TypeIcon'
import { ServiceIcon } from './ServiceGlyph'
import Icon from './Icon'

// «MIŞ Servis»: уйга/жойга чақириладиган хизматлар.
export default function ServiceSection({ onAdd, onOpenReviews }) {
  const { t, lang, account, serviceKind, setServiceKind } = useStore()
  const [q, setQ] = useState('')
  const [place, setPlace] = useState({ region: '', district: '' })
  const [urgent, setUrgent] = useState(false)

  const params = { type: 'service', q, ...place, urgent, ...(serviceKind ? { a_kind: serviceKind } : {}) }
  const result = useListings({ ...params, noshop: true })

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2 className="section-title"><TypeIcon type="service" size={34} /> {t('catService')}</h2>
          <p className="section-sub">{t('catServiceSub')}</p>
        </div>
      </div>

      <div className="chip-scroll no-scrollbar">
        {[{ key: '' }, ...SERVICE_KINDS].map((k) => (
          <button key={k.key} type="button" className={'cat-chip' + (serviceKind === k.key ? ' on' : '')} aria-pressed={serviceKind === k.key} onClick={() => setServiceKind(k.key)}>
            {k.key && <ServiceIcon kind={k.key} size={16} />}
            {k.key ? k.label[lang] : t('filterAll')}
          </button>
        ))}
      </div>

      <div className="filters card-soft">
        <div className="filter-row">
          <label className="field search-field">
            <span className="field-label">{t('search')}</span>
            <input type="search" value={q} placeholder={t('searchService')} onChange={(e) => setQ(e.target.value)} />
          </label>
          <RegionSelect region={place.region} district={place.district} onChange={(region, district) => setPlace({ region, district })} />
        </div>
        <div className="filter-row chips-row">
          <button type="button" className={'chip chip-urgent' + (urgent ? ' on' : '')} onClick={() => setUrgent((v) => !v)}>
            <Icon name="flame" size={14} /> {t('urgentOnly')}
          </button>
          <span className="count-note">{result.total} {t('resultsCount')}</span>
        </div>
      </div>

      <SaveSearchButton params={params} onLogin={account ? undefined : () => onAdd('service')} />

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
