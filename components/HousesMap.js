'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { createMap } from '@/lib/leaflet'
import { formatPrice } from '@/lib/format'
import { useListings } from '@/lib/useListings'
import MapCredit from './MapCredit'

const hasPoint = (l) => Number.isFinite(l.latitude) && Number.isFinite(l.longitude)

// Уйлар харитада — нархлари билан.
export default function HousesMap({ params, onClose }) {
  const { t, incCall } = useStore()
  const boxRef = useRef(null)
  const [err, setErr] = useState(false)
  const { items } = useListings({ ...params, map: true })
  const points = items.filter(hasPoint)
  const key = points.map((l) => l.id).join('|')

  useEffect(() => {
    let dead = false
    let map = null
    let timer = null
    createMap(boxRef.current).then((api) => {
      if (!api) return
      if (dead) { api.map.remove(); return }
      map = api.map
      const { L } = api
      points.forEach((l) => {
        // Матн textContent орқали қўйилади (XSS'дан ҳимоя).
        const label = document.createElement('span')
        label.textContent = formatPrice(l.price, l.currency)
        const marker = L.marker([l.latitude, l.longitude], {
          icon: L.divIcon({ className: 'map-price', html: label, iconSize: [0, 0] }),
        }).addTo(map)

        const pop = document.createElement('div')
        pop.className = 'map-pop'
        const add = (tag, text) => {
          const el = document.createElement(tag)
          el.textContent = text
          pop.appendChild(el)
          return el
        }
        add('strong', formatPrice(l.price, l.currency))
        add('span', [l.rooms ? `${l.rooms} ${t('roomsWord')}` : '', l.district, l.region].filter(Boolean).join(' · '))
        const call = add('a', '📞 ' + l.phone)
        call.href = 'tel:' + String(l.phone || '').replace(/[^\d+]/g, '')
        call.addEventListener('click', () => incCall(l.id))
        marker.bindPopup(pop)
      })
      if (points.length) map.fitBounds(points.map((l) => [l.latitude, l.longitude]), { padding: [60, 60], maxZoom: 15 })
      timer = setTimeout(() => map.invalidateSize(), 200)
    }).catch(() => setErr(true))
    return () => { dead = true; clearTimeout(timer); map?.remove() }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="full-modal" role="dialog" aria-modal="true">
      <div className="full-head">
        <button type="button" className="full-back" onClick={onClose}>← {t('back')}</button>
        <strong>{t('housesOnMap')} · {points.length}</strong>
        <button type="button" className="full-close" onClick={onClose} aria-label={t('close')}>✕</button>
      </div>
      {err && <p className="map-note">{t('mapError')}</p>}
      <div className="map-box map-box-full" ref={boxRef} />
      <MapCredit className="map-credit-bar" />
    </div>
  )
}
