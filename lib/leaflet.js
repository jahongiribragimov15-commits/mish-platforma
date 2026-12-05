// Leaflet фақат браузерда ишлайди — шунинг учун динамик юкланади.
export const UZ_CENTER = [41.3111, 69.2797] // Тошкент

export async function createMap(el, center = UZ_CENTER, zoom = 11) {
  const mod = await import('leaflet')
  const L = mod.default || mod
  if (!el.isConnected) return null
  el._mishMap?.remove()
  const map = L.map(el).setView(center, zoom)
  // Модал очилганда ёки ўлчам ўзгарганда харита қайта чизилади.
  const refresh = () => { if (!gone && el.isConnected) map.invalidateSize() }
  let gone = false
  const timer = setTimeout(refresh, 250)
  const late = setTimeout(refresh, 800)
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh)
  observer?.observe(el)
  const remove = map.remove.bind(map)
  map.remove = () => {
    if (gone) return map
    gone = true
    clearTimeout(timer)
    clearTimeout(late)
    observer?.disconnect()
    if (el._mishMap === map) el._mishMap = null
    return remove()
  }
  el._mishMap = map
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map)
  return { L, map }
}

export function pinIcon(L) {
  return L.divIcon({ className: 'map-pin', html: '📍', iconSize: [34, 34], iconAnchor: [17, 32] })
}
