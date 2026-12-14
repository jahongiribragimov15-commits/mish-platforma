'use client'
import { useEffect, useRef } from 'react'
import { createMap, pinIcon } from '@/lib/leaflet'

// Дўкон ёки эълон жойлашуви (фақат кўриш). radius — нуқта атрофидаги доира (метр).
export default function ShopMap({ lat, lng, radius = 0 }) {
  const box = useRef(null)
  useEffect(() => {
    let dead = false
    let map = null
    let timer = null
    createMap(box.current, [lat, lng], radius ? 14 : 15).then((api) => {
      if (!api) return
      if (dead) { api.map.remove(); return }
      map = api.map
      // Саҳифани суришда харита тасодифан катталашиб кетмасин.
      map.scrollWheelZoom.disable()
      if (radius) api.L.circle([lat, lng], { radius, color: '#4f46e5', weight: 1.5, fillOpacity: 0.1, interactive: false }).addTo(map)
      api.L.marker([lat, lng], { icon: pinIcon(api.L) }).addTo(map)
      timer = setTimeout(() => map.invalidateSize(), 200)
    }).catch(() => {})
    return () => { dead = true; clearTimeout(timer); map?.remove() }
  }, [lat, lng, radius])
  return <div className="map-box map-box-picker" ref={box} />
}
