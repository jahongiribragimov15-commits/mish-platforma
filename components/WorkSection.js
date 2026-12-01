'use client'
import { useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { localize } from '@/lib/translit'
import ListingCard from './ListingCard'
import RegionSelect from './RegionSelect'

const SCOPES = [
  { key: 'all', label: 'scopeAll' },
  { key: 'worker', label: 'scopeWorker' },
  { key: 'employer', label: 'scopeEmployer' },
]

export default function WorkSection({ onAdd, onOpenReviews }) {
  const { t, lang, listings, professions, getRating } = useStore()
  const [scope, setScope] = useState('all')
  const [q, setQ] = useState('')
  const [region, setRegion] = useState('')
  const [district, setDistrict] = useState('')
  const [profession, setProfession] = useState('')
  const [urgentOnly, setUrgentOnly] = useState(false)

  const items = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return listings
      .filter((l) => l.type === 'work' || l.type === 'employer')
      .filter((l) => (scope === 'worker' ? l.type === 'work' : scope === 'employer' ? l.type === 'employer' : true))
      .filter((l) => (region ? l.region === region : true))
      .filter((l) => (district ? l.district === district : true))
      .filter((l) => (profession ? l.profession === profession : true))
      .filter((l) => (urgentOnly ? l.urgent : true))
      .filter((l) => {
        if (!ql) return true
        return (
          (l.name || '').toLowerCase().includes(ql) ||
          (l.profession || '').toLowerCase().includes(ql) ||
          (l.desc || '').toLowerCase().includes(ql) ||
          (l.district || '').toLowerCase().includes(ql) ||
          (l.region || '').toLowerCase().includes(ql)
        )
      })
      .sort((a, b) => {
        if (a.urgent !== b.urgent) return a.urgent ? -1 : 1
        const ra = getRating(a.id).avg
        const rb = getRating(b.id).avg
        if (rb !== ra) return rb - ra
        return (b.createdAt || 0) - (a.createdAt || 0)
      })
  }, [listings, scope, q, region, district, profession, urgentOnly, getRating])

  return (
    <section className="section accent-work">
      <div className="section-head">
        <div>
          <h2 className="section-title">{t('tabWork')}</h2>
          <p className="section-sub">{t('tabWorkSub')}</p>
        </div>
        <button className="btn btn-primary btn-work" onClick={() => onAdd('work')}>
          + {t('postNow')}
        </button>
      </div>

      <div className="scope-tabs">
        {SCOPES.map((s) => (
          <button
            key={s.key}
            className={'scope-btn' + (scope === s.key ? ' on' : '')}
            onClick={() => setScope(s.key)}
          >
            {t(s.label)}
          </button>
        ))}
      </div>

      <div className="filters card-soft">
        <div className="filter-row">
          <label className="field search-field">
            <span className="field-label">🔍 {t('search')}</span>
            <input
              type="search"
              value={q}
              placeholder={t('searchWork')}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <RegionSelect region={region} district={district} onChange={(r, d) => { setRegion(r); setDistrict(d) }} />
          <label className="field">
            <span className="field-label">{t('professionLabel')}</span>
            <select value={profession} onChange={(e) => setProfession(e.target.value)}>
              <option value="">{t('allProfessions')}</option>
              {professions.map((p) => (
                <option key={p} value={p}>{localize(p, lang)}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="filter-row chips-row">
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
          <div className="empty-emoji">🛠️</div>
          <h3>{t('noResults')}</h3>
          <p>{t('tryOtherFilter')}</p>
          <button className="btn btn-primary btn-work" onClick={() => onAdd('work')}>+ {t('postNow')}</button>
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
