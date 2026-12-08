'use client'
import TypeIcon from './TypeIcon'
import { useStore } from '@/lib/store'
import { PROFESSION_GROUPS } from '@/lib/professions'
import { localize } from '@/lib/translit'
import { useListings } from '@/lib/useListings'
import RegionSelect from './RegionSelect'
import AttrFields, { ProfessionOptions } from './AttrFields'
import ListingResults from './ListingResults'
import SaveSearchButton from './SaveSearchButton'
import { attrParams } from './CatalogSection'
import FilterSheet, { FilterBar, SheetGroup, PriceFields, SortChips, ToggleChips, useFilters } from './FilterSheet'

const SCOPES = [
  { key: 'all', label: 'scopeAll' },
  { key: 'worker', label: 'scopeWorker' },
  { key: 'employer', label: 'scopeEmployer' },
]

const TYPES = { all: 'work,employer', worker: 'work', employer: 'employer' }
const START = { q: '', region: '', district: '', group: '', profession: '', urgent: false, favOnly: false, nearMe: false, priceMin: '', priceMax: '', sort: 'new' }

export default function WorkSection({ onAdd, onOpenReviews }) {
  const { t, lang, account, professions, favorites, myRegion, setMyRegion, workScope: scope, setWorkScope: setScope } = useStore()
  const fl = useFilters(START)
  const { d, setD, setVal } = fl

  // Қидирув параметрлари (рўйхат ва «Обуна бўлиш» учун бир хил).
  const search = (f, attrs) => {
    const { favOnly, nearMe, ...filters } = f
    const region = myRegion || f.region
    return { ...filters, ...attrParams(attrs), type: TYPES[scope] || TYPES.all, range: true, ...(nearMe && region ? { region } : {}) }
  }
  const { favOnly } = fl.f
  const result = useListings({ ...search(fl.f, fl.attrs), noshop: true, ...(favOnly ? { ids: (favorites || []).join(',') || '-' } : {}) })
  const group = PROFESSION_GROUPS.find((g) => g.key === d.group)

  const apply = () => {
    if (fl.d.region) setMyRegion(fl.d.region)
    fl.apply()
  }

  return (
    <section className="section accent-work">
      <div className="section-head">
        <div>
          <h2 className="section-title">{t('tabWork')}</h2>
          <p className="section-sub">{t('tabWorkSub')}</p>
        </div>
      </div>

      <FilterBar value={fl.f.q} onChange={fl.setQ} placeholder={t('searchWork')} active={fl.active} onOpen={fl.open} />

      <div className="chip-scroll no-scrollbar">
        {SCOPES.map((s) => (
          <button key={s.key} type="button" className={'cat-chip' + (scope === s.key ? ' on' : '')} aria-pressed={scope === s.key} onClick={() => setScope(s.key)}>
            {t(s.label)}
          </button>
        ))}
      </div>

      <FilterSheet filters={{ ...fl, apply }} total={result.total}>
        <SheetGroup title={t('filterPlace')}>
          <div className="fsheet-two">
            <RegionSelect region={d.region} district={d.district} onChange={(region, district) => setD({ region, district })} />
          </div>
        </SheetGroup>
        <SheetGroup title={t('professionLabel')}>
          <div className="fsheet-two">
            <label className="field">
              <span className="field-label">{t('filterSector')}</span>
              <select value={d.group} onChange={(e) => setD({ group: e.target.value, profession: '' })}>
                <option value="">{t('filterAllSectors')}</option>
                {PROFESSION_GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label[lang]}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">{t('professionLabel')}</span>
              <select value={d.profession} onChange={setVal('profession')}>
                <option value="">{t('allProfessions')}</option>
                {group
                  ? group.items.map((p) => <option key={p} value={p}>{localize(p, lang)}</option>)
                  : <ProfessionOptions extra={professions} />}
              </select>
            </label>
          </div>
          <AttrFields type="work" value={fl.da} onChange={fl.setDA} filter />
        </SheetGroup>
        <SheetGroup title={t('salaryLabel')}>
          <PriceFields filters={fl} fromLabel={t('salaryFrom')} toLabel={t('salaryTo')} />
        </SheetGroup>
        <SortChips filters={fl} />
        <SheetGroup>
          <ToggleChips filters={fl} keys={['nearMe', 'urgent', 'favOnly']} nearHint={!myRegion && !d.region} />
        </SheetGroup>
        <SaveSearchButton params={search(d, fl.da)} onLogin={account ? undefined : () => onAdd('work')} />
      </FilterSheet>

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
