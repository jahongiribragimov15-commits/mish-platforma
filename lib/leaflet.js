// Leaflet фақат браузерда ишлайди — шунинг учун динамик юкланади.
import { tileUrl, isDarkTheme, OSM_TILES, TILE_CLASS } from './tiles'

export const UZ_CENTER = [41.3111, 69.2797] // Тошкент

const zoomIcon = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`

export async function createMap(el, center = UZ_CENTER, zoom = 11) {
  const mod = await import('leaflet')
  const L = mod.default || mod
  if (!el?.isConnected) return null
  el._mishMap?.remove()
  const map = L.map(el, { attributionControl: false, zoomControl: false }).setView(center, zoom)
  L.control.zoom({ position: 'bottomright', zoomInText: zoomIcon('M12 5v14M5 12h14'), zoomOutText: zoomIcon('M5 12h14') }).addTo(map)
  const tiles = L.tileLayer(tileUrl(isDarkTheme()), { maxZoom: 19, className: TILE_CLASS }).addTo(map)
  // CARTO жавоб бермаса (бирорта плитка чиқмай хато кетса) — OSM плиткаларига ўтилади.
  let loaded = 0
  let failed = 0
  let fallback = false
  tiles.on('tileload', () => { loaded++ })
  tiles.on('tileerror', () => {
    if (!fallback && !loaded && ++failed >= 4) { fallback = true; tiles.setUrl(OSM_TILES); tiles.getContainer()?.classList.add('tiles-osm') }
  })
  // Тун/кун режими алмашса харита услуби ҳам алмашади.
  const themeWatch = new MutationObserver(() => { if (!fallback) tiles.setUrl(tileUrl(isDarkTheme())) })
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  // Модал очилганда (анимация, scroll, кечикиб чиққан ўлчам) харита кулранг бўлиб қолмаслиги учун
  // ўлчам қайта ҳисобланади; ўлчам ўзгармаган бўлса ҳам кўринмаган плиткалар қайта чизилади.
  let gone = false
  const refresh = () => {
    if (gone || !el.isConnected || !el.clientWidth || !el.clientHeight) return false
    map.invalidateSize({ pan: false })
    return true
  }
  // 2 сониядан кейин ҳам битта плитка чизилмаган бўлса — қатлам бир марта қайта юкланади.
  const rescue = () => { if (refresh() && !el.querySelector('.leaflet-tile-loaded')) tiles.redraw() }
  const timers = [setTimeout(refresh, 250), setTimeout(refresh, 800), setTimeout(rescue, 2000)]
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh)
  resize?.observe(el)
  const seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting)) refresh() })
  seen?.observe(el)
  const modal = el.closest('.modal')
  modal?.addEventListener('animationend', refresh)
  window.addEventListener('resize', refresh)

  const remove = map.remove.bind(map)
  map.remove = () => {
    if (gone) return map
    gone = true
    timers.forEach(clearTimeout)
    themeWatch.disconnect()
    resize?.disconnect()
    seen?.disconnect()
    modal?.removeEventListener('animationend', refresh)
    window.removeEventListener('resize', refresh)
    if (el._mishMap === map) el._mishMap = null
    return remove()
  }
  el._mishMap = map
  return { L, map }
}

export function pinIcon(L) {
  return L.divIcon({ className: 'map-pin', html: '📍', iconSize: [34, 34], iconAnchor: [17, 32] })
}
