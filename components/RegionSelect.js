'use client'
import { REGIONS } from '@/lib/data'
import { useStore } from '@/lib/store'
import { localize } from '@/lib/translit'

export default function RegionSelect({ region, district, onChange, accent }) {
  const { t, lang } = useStore()
  const ds = region ? (REGIONS.find((r) => r.name === region)?.districts || []) : []

  return (
    <>
      <label className={'field' + (accent ? ' ' + accent : '')}>
        <span className="field-label">{t('regionLabel')}</span>
        <select value={region} onChange={(e) => onChange(e.target.value, '')}>
          <option value="">{t('allRegions')}</option>
          {REGIONS.map((r) => (
            <option key={r.name} value={r.name}>{localize(r.name, lang)}</option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="field-label">{t('districtLabel')}</span>
        <select value={district} onChange={(e) => onChange(region, e.target.value)} disabled={!region}>
          <option value="">{t('allDistricts')}</option>
          {ds.map((d) => (
            <option key={d} value={d}>{localize(d, lang)}</option>
          ))}
        </select>
      </label>
    </>
  )
}
