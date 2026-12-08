'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import Icon from './Icon'

const SORTS = [
  { key: 'new', label: 'sortNew' },
  { key: 'cheap', label: 'sortCheap' },
  { key: 'expensive', label: 'sortExpensive' },
]

// Бўлим фильтри: f — қўлланган қийматлар, draft — ойнада ўзгартирилаётган нусха.
// Қидирув сатри (q) ойнадан ташқарида ва дарҳол ишлайди.
export function useFilters(start) {
  const [f, setF] = useState(start)
  const [attrs, setAttrs] = useState({})
  const [draft, setDraft] = useState(null) // null — ойна ёпиқ

  const d = draft ? draft.f : f
  const da = draft ? draft.attrs : attrs
  const active = Object.keys(start).filter((k) => k !== 'q' && k !== 'district' && f[k] !== start[k]).length + Object.keys(attrs).length

  return {
    f,
    attrs,
    d,
    da,
    active,
    isOpen: !!draft,
    setQ: (q) => setF((v) => ({ ...v, q })),
    open: () => setDraft({ f, attrs }),
    close: () => setDraft(null),
    apply: () => {
      setF((cur) => ({ ...draft.f, q: cur.q }))
      setAttrs(draft.attrs)
      setDraft(null)
    },
    clear: () => setDraft((x) => ({ f: { ...start, q: x.f.q }, attrs: {} })),
    // Ойнасиз ҳамма фильтрни олиб ташлаш (қидирув сатри қолади).
    reset: () => { setF((cur) => ({ ...start, q: cur.q })); setAttrs({}); setDraft(null) },
    setD: (patch) => setDraft((x) => ({ ...x, f: { ...x.f, ...patch } })),
    setDA: (a) => setDraft((x) => ({ ...x, attrs: a })),
    // input/select учун: setVal('priceMin')(e)
    setVal: (key) => (e) => { const value = e.target.value; setDraft((x) => ({ ...x, f: { ...x.f, [key]: value } })) },
    flip: (key) => () => setDraft((x) => ({ ...x, f: { ...x.f, [key]: !x.f[key] } })),
  }
}

// Тепадаги ягона қатор: ихчам қидирув ва «Filtr» тугмаси.
export function FilterBar({ value, onChange, placeholder, active, onOpen, children }) {
  const { t } = useStore()
  return (
    <div className="fbar">
      <label className="fbar-search">
        <Icon name="search" size={18} strokeWidth={2} />
        <input type="search" value={value} placeholder={placeholder || t('searchShort')} aria-label={t('search')} onChange={(e) => onChange(e.target.value)} />
      </label>
      {children}
      <button type="button" className={'fbar-btn' + (active ? ' on' : '')} onClick={onOpen} aria-haspopup="dialog">
        <Icon name="sliders" size={18} strokeWidth={2} />
        <span>{t('filterBtn')}{active ? ` (${active})` : ''}</span>
      </button>
    </div>
  )
}

// Пастдан чиқадиган фильтр ойнаси: «Tozalash» ва «Qo'llash».
export default function FilterSheet({ filters, total, children }) {
  const { t } = useStore()
  const { isOpen, close, apply, clear } = filters

  useEffect(() => {
    if (!isOpen) return undefined
    const onKey = (e) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('sheet-open')
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('sheet-open') }
  }, [isOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null
  return (
    <div className="modal-overlay" onClick={close}>
      <div className="modal fsheet" role="dialog" aria-modal="true" aria-label={t('filterTitle')} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="sheet-title">
            <span className="sheet-ic accent"><Icon name="sliders" size={18} strokeWidth={2.2} /></span>
            <div>
              <h2>{t('filterTitle')}</h2>
              {typeof total === 'number' && <p className="add-sub">{total} {t('resultsCount')}</p>}
            </div>
          </div>
          <button type="button" className="modal-close" onClick={close} aria-label={t('close')}><Icon name="close" size={20} /></button>
        </div>
        <div className="modal-body fsheet-body">{children}</div>
        <div className="fsheet-actions">
          <button type="button" className="btn btn-ghost" onClick={clear}>{t('filterClear')}</button>
          <button type="button" className="btn btn-primary" onClick={apply}>{t('filterApply')}</button>
        </div>
      </div>
    </div>
  )
}

// Ойна ичидаги сарлавҳали бўлак.
export function SheetGroup({ title, children }) {
  return (
    <div className="fsheet-group">
      {title && <span className="fsheet-title">{title}</span>}
      {children}
    </div>
  )
}

// Нарх (ёки маош) оралиғи.
export function PriceFields({ filters, fromLabel, toLabel }) {
  const { t } = useStore()
  const { d, setVal } = filters
  return (
    <div className="fsheet-two">
      <label className="field">
        <span className="field-label">{fromLabel || t('priceMin')}</span>
        <input type="number" inputMode="numeric" min="0" value={d.priceMin} onChange={setVal('priceMin')} placeholder="0" />
      </label>
      <label className="field">
        <span className="field-label">{toLabel || t('priceMax')}</span>
        <input type="number" inputMode="numeric" min="0" value={d.priceMax} onChange={setVal('priceMax')} />
      </label>
    </div>
  )
}

// Саралаш.
export function SortChips({ filters }) {
  const { t } = useStore()
  const { d, setD } = filters
  return (
    <SheetGroup title={t('sortLabel')}>
      <div className="fsheet-chips">
        {SORTS.map((s) => (
          <button key={s.key} type="button" className={'cat-chip' + (d.sort === s.key ? ' on' : '')} aria-pressed={d.sort === s.key} onClick={() => setD({ sort: s.key })}>
            {t(s.label)}
          </button>
        ))}
      </div>
    </SheetGroup>
  )
}

// «Шошилинч», «Сақланганлар», «Менга яқин» белгилари.
export function ToggleChips({ filters, keys, nearHint }) {
  const { t } = useStore()
  const { d, flip } = filters
  const LABEL = { urgent: ['flame', 'urgentOnly'], favOnly: ['bookmark', 'favoritesOnly'], nearMe: ['pin', 'nearMe'] }
  return (
    <div className="fsheet-chips">
      {keys.map((k) => (
        <button key={k} type="button" className={'cat-chip' + (d[k] ? ' on' : '')} aria-pressed={!!d[k]} onClick={flip(k)}>
          <Icon name={LABEL[k][0]} size={15} strokeWidth={2} /> {t(LABEL[k][1])}
        </button>
      ))}
      {nearHint && d.nearMe && <span className="near-hint">{t('nearMeHint')}</span>}
    </div>
  )
}
