'use client'
import TypeIcon from './TypeIcon'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import { PROFESSION_GROUPS } from '@/lib/professions'
import { localize } from '@/lib/translit'
import { useListings } from '@/lib/useListings'
import RegionSelect from './RegionSelect'
import AttrFields, { ProfessionOptions } from './AttrFields'
import ListingResults from './ListingResults'
import SaveSearchButton from './SaveSearchButton'
import { attrParams } from './CatalogSection'

const SCOPES = [
  { key: 'all', label: 'scopeAll' },
  { key: 'worker', label: 'scopeWorker' },
  { key: 'employer', label: 'scopeEmployer' },
]

const SORTS = [
  { key: 'new', label: 'sortNew' },
  { key: 'cheap', label: 'sortCheap' },
  { key: 'expensive', label: 'sortExpensive' },
]

const TYPES = { all: 'work,employer', worker: 'work', employer: 'employer' }
const START = { q: '', region: '', district: '', group: '', profession: '', urgent: false, favOnly: false, nearMe: false, priceMin: '', priceMax: '', sort: 'new' }

export default function WorkSection({ onAdd, onOpenReviews }) {
  const { t, lang, account, professions, favorites, myRegion, setMyRegion, workScope: scope, setWorkScope: setScope } = useStore()
  const [f, setF] = useState(START)
  const [attrs, setAttrs] = useState({})
  const set = (key) => (e) => setF((v) => ({ ...v, [key]: e.target.value }))
  const toggle = (key) => () => setF((v) => ({ ...v, [key]: !v[key] }))
  const activeRegion = myRegion || f.region

  const { favOnly, nearMe, ...filters } = f
  const result = useListings({
    ...filters,
    ...attrParams(attrs),
    type: TYPES[scope] || TYPES.all,
    noshop: true,
    range: true,
    ...(nearMe && activeRegion ? { region: activeRegion } : {}),
    ...(favOnly ? { ids: (favorites || []).join(',') || '-' } : {}),
  })
  const group = PROFESSION_GROUPS.find((g) => g.key === f.group)

  return (
    <section className="section accent-work">
      <div className="section-head">
        <div>
          <h2 className="section-title">{t('tabWork')}</h2>
          <p className="section-sub">{t('tabWorkSub')}</p>
        </div>
      </div>

      <div className="scope-tabs">
        {SCOPES.map((s) => (
          <button key={s.key} type="button" className={'scope-btn' + (scope === s.key ? ' on' : '')} onClick={() => setScope(s.key)}>
            {t(s.label)}
          </button>
        ))}
      </div>

      <div className="sector-row">
        <button type="button" className={'chip' + (!f.group ? ' on' : '')} onClick={() => setF((v) => ({ ...v, group: '', profession: '' }))}>{t('filterAll')}</button>
        {PROFESSION_GROUPS.map((g) => (
          <button key={g.key} type="button" className={'chip' + (f.group === g.key ? ' on' : '')} onClick={() => setF((v) => ({ ...v, group: g.key, profession: '' }))}>
            {g.icon} {g.label[lang]}
          </button>
        ))}
      </div>

      <div className="filters card-soft">
        <div className="filter-row">
          <label className="field search-field">
            <span className="field-label">🔍 {t('search')}</span>
            <input type="search" value={f.q} placeholder={t('searchWork')} onChange={set('q')} />
          </label>
          <RegionSelect region={f.region} district={f.district} onChange={(region, district) => { setF((v) => ({ ...v, region, district })); if (region) setMyRegion(region) }} />
          <label className="field">
            <span className="field-label">{t('professionLabel')}</span>
            <select value={f.profession} onChange={set('profession')}>
              <option value="">{t('allProfessions')}</option>
              {group
                ? group.items.map((p) => <option key={p} value={p}>{localize(p, lang)}</option>)
                : <ProfessionOptions extra={professions} />}
            </select>
          </label>
        </div>
        <AttrFields type="work" value={attrs} onChange={setAttrs} filter />
        <div className="filter-row price-row">
          <label className="field">
            <span className="field-label">{t('salaryFrom')}</span>
            <input type="number" min="0" value={f.priceMin} onChange={set('priceMin')} placeholder="0" />
          </label>
          <label className="field">
            <span className="field-label">{t('salaryTo')}</span>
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
          <button type="button" className={'chip chip-urgent' + (f.urgent ? ' on' : '')} onClick={toggle('urgent')}>🔥 {t('urgentOnly')}</button>
          <button type="button" className={'chip chip-fav' + (favOnly ? ' on' : '')} onClick={toggle('favOnly')}>❤️ {t('favoritesOnly')}</button>
          <span className="count-note">{result.total} {t('resultsCount')}</span>
        </div>
      </div>

      <SaveSearchButton
        params={{ ...filters, ...attrParams(attrs), type: TYPES[scope] || TYPES.all, range: true, ...(nearMe && activeRegion ? { region: activeRegion } : {}) }}
        onLogin={account ? undefined : () => onAdd('work')}
      />

      <ListingResults
        result={result}
        onOpenReviews={onOpenReviews}
        empty={(
          <div className="empty">
            <div className="empty-emoji"><TypeIcon type="work" size={72} /></div>
            <h3>{t('noResults')}</h3>
            <p>{t('tryOtherFilter')}</p>
            <button className="btn btn-primary btn-work" onClick={() => onAdd('work')}>+ {t('postNow')}</button>
          </div>
        )}
      />
    </section>
  )
}
