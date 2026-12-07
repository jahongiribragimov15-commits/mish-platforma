'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { createMap, pinIcon, UZ_CENTER } from '@/lib/leaflet'

const round = (n) => Math.round(n * 1e6) / 1e6

// Эълон бериш: харитадан нуқта қўйиш ёки «Менинг жойлашувим».
export default function MapPicker({ value, onChange, label }) {
  const { t } = useStore()
  const boxRef = useRef(null)
  const apiRef = useRef(null)
  const markerRef = useRef(null)
  const changeRef = useRef(onChange)
  changeRef.current = onChange
  const valueRef = useRef(value)
  const [ready, setReady] = useState(false)
  const [locating, setLocating] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    let dead = false
    let timer = null
    let observer = null
    // Таҳрирлашда харита дўкон/эълон турган жойдан очилади.
    const start = valueRef.current
    createMap(boxRef.current, start ? [start.lat, start.lng] : UZ_CENTER, start ? 15 : 11).then((api) => {
      if (!api) return
      if (dead) { api.map.remove(); return }
      apiRef.current = api
      api.map.on('click', (e) => {
        const p = e.latlng.wrap()
        changeRef.current({ lat: round(p.lat), lng: round(p.lng) })
      })
      // Модал анимацияси тугагач ва ўлчам ўзгарганда харита кулранг қолмаслиги учун.
      const fit = () => { if (!dead && boxRef.current?.clientWidth) api.map.invalidateSize({ pan: false }) }
      timer = setTimeout(fit, 250)
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(fit)
        observer.observe(boxRef.current)
      }
      setReady(true)
    }).catch(() => setErr('mapError'))
    return () => {
      dead = true
      clearTimeout(timer)
      observer?.disconnect()
      apiRef.current?.map.remove()
      apiRef.current = null
      markerRef.current = null
    }
  }, [])

  useEffect(() => {
    const api = apiRef.current
    if (!ready || !api) return
    if (!value) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    const pos = [value.lat, value.lng]
    if (markerRef.current) markerRef.current.setLatLng(pos)
    else markerRef.current = api.L.marker(pos, { icon: pinIcon(api.L) }).addTo(api.map)
  }, [value, ready])

  const locate = () => {
    if (!navigator.geolocation) { setErr('geoError'); return }
    setLocating(true)
    setErr('')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const next = { lat: round(p.coords.latitude), lng: round(p.coords.longitude) }
        setLocating(false)
        if (!apiRef.current) return
        changeRef.current(next)
        apiRef.current.map.setView([next.lat, next.lng], 16)
      },
      () => { setLocating(false); setErr('geoError') },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  return (
    <div className="field map-field">
      <span className="field-label">📍 {label || t('mapPickLabel')}</span>
      <div className="map-tools">
        <button type="button" className="btn btn-ghost sm" onClick={locate} disabled={locating}>
          🎯 {locating ? '…' : t('myLocation')}
        </button>
        {value && <button type="button" className="btn btn-ghost sm" onClick={() => onChange(null)}>✕ {t('mapClear')}</button>}
      </div>
      <div className="map-box map-box-picker" ref={boxRef} />
      <p className="field-note">{value ? `✓ ${value.lat}, ${value.lng}` : t('mapPickHint')}</p>
      {err && <p className="form-error">{t(err)}</p>}
    </div>
  )
}
