'use client'
import { useStore } from '@/lib/store'
import { attrFields } from '@/lib/attrs'
import { PROFESSION_GROUPS, ALL_PROFESSIONS } from '@/lib/professions'
import { localize } from '@/lib/translit'

// Хусусиятлар: эълон формасида ҳам, фильтрда ҳам. filter=true — «Барчаси» танлови билан.
export default function AttrFields({ type, value, onChange, filter }) {
  const { t, lang } = useStore()
  const fields = attrFields(type).filter((f) => !f.picker).filter((f) => !filter || (f.kind !== 'number' && !f.noFilter))
  const set = (key, v) => onChange({ ...value, [key]: v })
  const flags = fields.filter((f) => f.kind === 'bool')

  return (
    <>
      <div className={filter ? 'filter-row' : 'form-grid'}>
        {fields.filter((f) => f.kind !== 'bool').map((f) => (
          <label className="field" key={f.key}>
            <span className="field-label">{f.label[lang]}</span>
            {f.kind === 'select' ? (
              <select value={value[f.key] || ''} onChange={(e) => set(f.key, e.target.value)}>
                <option value="">{filter ? t('filterAll') : '—'}</option>
                {f.options.map((o) => <option key={o.v} value={o.v}>{o.label[lang]}</option>)}
              </select>
            ) : (
              <input type="number" inputMode="decimal" min="0" max={f.max} step={f.step || '1'} value={value[f.key] || ''} onChange={(e) => set(f.key, e.target.value)} />
            )}
          </label>
        ))}
      </div>
      {flags.length > 0 && (
        <div className="flag-row">
          {flags.map((f) => (
            <button key={f.key} type="button" className={'chip' + (value[f.key] ? ' on' : '')} aria-pressed={!!value[f.key]} onClick={() => set(f.key, !value[f.key])}>
              {value[f.key] ? '✓ ' : ''}{f.label[lang]}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

// Касблар рўйхати — соҳалар бўйича гуруҳланган.
export function ProfessionOptions({ extra = [] }) {
  const { t, lang } = useStore()
  const custom = extra.filter((p) => !ALL_PROFESSIONS.includes(p))
  return (
    <>
      {PROFESSION_GROUPS.map((g) => (
        <optgroup key={g.key} label={`${g.icon} ${g.label[lang]}`}>
          {g.items.map((p) => <option key={p} value={p}>{localize(p, lang)}</option>)}
        </optgroup>
      ))}
      {custom.length > 0 && (
        <optgroup label={'➕ ' + t('profOther')}>
          {custom.map((p) => <option key={p} value={p}>{localize(p, lang)}</option>)}
        </optgroup>
      )}
    </>
  )
}
