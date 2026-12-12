'use client'
// Енгил мини-харита: Leaflet'сиз, бир нечта плитка расми. Чат хабарлари ва формадаги кўриниш учун.
import { useStore } from '@/lib/store'
import { tileUrl, TILE_CLASS, HAS_CARTO } from '@/lib/tiles'

const ZOOM = 15

export default function StaticMap({ lat, lng }) {
  const { theme } = useStore()
  const n = 2 ** ZOOM
  const x = ((lng + 180) / 360) * n
  const y = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n
  const url = tileUrl(theme === 'dark').replace('{s}', 'a').replace('{r}', '@2x')
  const tiles = []
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const tx = Math.floor(x) + dx
      const ty = Math.floor(y) + dy
      tiles.push(
        <img key={`${tx}-${ty}`} src={url.replace('{z}', ZOOM).replace('{x}', tx).replace('{y}', ty)} alt="" loading="lazy" decoding="async" draggable="false" className={TILE_CLASS}
          style={{ left: `calc(50% + ${(tx - x) * 256}px)`, top: `calc(50% + ${(ty - y) * 256}px)` }} />
      )
    }
  }
  return (
    <span className="smap">
      {tiles}
      <span className="smap-pin" aria-hidden="true">📍</span>
      <small className="smap-credit">© OSM{HAS_CARTO ? ' © CARTO' : ''}</small>
    </span>
  )
}
