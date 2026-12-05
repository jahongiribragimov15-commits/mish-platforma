'use client'
import { useEffect, useRef } from 'react'
import { createMap, pinIcon } from '@/lib/leaflet'

// Дўкон жойлашуви (фақат кўриш).
export default function ShopMap({ lat, lng }) {
  const box = useRef(null)
  useEffect(() => {
    let dead = false
    let map = null
    let timer = null
    createMap(box.current, [lat, lng], 15).then((api) => {
      if (!api) return
      if (dead) { api.map.remove(); return }
      map = api.map
      api.L.marker([lat, lng], { icon: pinIcon(api.L) }).addTo(map)
      timer = setTimeout(() => map.invalidateSize(), 200)
    }).catch(() => {})
    return () => { dead = true; clearTimeout(timer); map?.remove() }
  }, [lat, lng])
  return <div className="map-box map-box-picker" ref={box} />
}
