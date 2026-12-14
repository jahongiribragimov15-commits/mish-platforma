'use client'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import LocationPicker from './LocationPicker'
import StaticMap from './StaticMap'
import MapCredit from './MapCredit'

// Формадаги жойлашув майдони: тугма босилса тўлиқ экранли харита очилади.
export default function MapPicker({ value, onChange, label }) {
  const { t } = useStore()
  const [open, setOpen] = useState(false)

  return (
    <div className="field map-field">
      <span className="field-label">📍 {label || t('mapPickLabel')}</span>
      {value && (
        <button type="button" className="map-preview" onClick={() => setOpen(true)}>
          <StaticMap lat={value.lat} lng={value.lng} />
        </button>
      )}
      {value && <MapCredit />}
      {value?.landmark && <p className="field-note">🧭 {value.landmark}</p>}
      <p className="field-note">{t('lpPublicNote')}</p>
      <div className="map-tools">
        <button type="button" className="btn btn-ghost sm" onClick={() => setOpen(true)}>🗺️ {t(value ? 'lpChange' : 'lpChoose')}</button>
        {value && <button type="button" className="btn btn-ghost sm" onClick={() => onChange(null)}>✕ {t('mapClear')}</button>}
      </div>
      {open && (
        <LocationPicker
          initial={value}
          landmark={value?.landmark || ''}
          withLandmark
          title={label || t('mapPickLabel')}
          onClose={() => setOpen(false)}
          onDone={(p) => { setOpen(false); onChange(p) }}
        />
      )}
    </div>
  )
}
