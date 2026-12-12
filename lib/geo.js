'use client'
// Фойдаланувчи жойлашуви, масофа ва манзил қидируви.
import { useEffect, useSyncExternalStore } from 'react'

export const round6 = (n) => Math.round(n * 1e6) / 1e6

// Позиция фақат хотирада туради: серверга юборилмайди ва сақланмайди.
let mine = null
let asked = false
const listeners = new Set()
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
const setMine = (p) => { mine = p; listeners.forEach((fn) => fn()) }

export function locate() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { reject(new Error('geo')); return }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const next = { lat: round6(p.coords.latitude), lng: round6(p.coords.longitude) }
        setMine(next)
        resolve(next)
      },
      reject,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  })
}

// Рухсат аввал берилган бўлсагина жой жимгина олинади — саҳифа очилиши билан сўралмайди.
export function useMyPosition() {
  const pos = useSyncExternalStore(subscribe, () => mine, () => null)
  useEffect(() => {
    if (asked || !navigator.permissions?.query) return
    asked = true
    navigator.permissions.query({ name: 'geolocation' })
      .then((s) => { if (s.state === 'granted') locate().catch(() => {}) })
      .catch(() => {})
  }, [])
  return pos
}

// Тўғри чизиқ бўйича масофа (км).
export function distanceKm(a, b) {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}

// Тахминий вақт: 1,2 км гача пиёда (5 км/соат), узоқроғи — машинада шаҳар тезлигида (30 км/соат).
// Йўл тўғри чизиқдан ўртача 1,3 баробар узун.
export function etaMinutes(km) {
  const road = km * 1.3
  return Math.max(1, Math.round((road / (km <= 1.2 ? 5 : 30)) * 60))
}

export const kmText = (km) => (km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`)

export const pointOf = (x) => (Number.isFinite(x?.latitude) && Number.isFinite(x?.longitude) ? { lat: x.latitude, lng: x.longitude } : null)

export const yandexUrl = (p) => `https://yandex.com/maps/?pt=${p.lng},${p.lat}&z=16&l=map`
export const googleUrl = (p) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`

// Манзил қидирув: асосий — Photon (ёзиш давомида); жавоб бермаса ва фойдаланувчи Enter босса — Nominatim.
// Қидирув матни тўғридан-тўғри шу хизматларга кетади (махфийлик сиёсатида ёзилган).
export async function searchPlaces(q, { near, signal, submit = false } = {}) {
  const at = near || { lat: 41.3111, lng: 69.2797 }
  try {
    const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&bbox=55.9,37.1,73.2,45.6&lat=${at.lat}&lon=${at.lng}`, { signal })
    if (!res.ok) throw new Error('photon')
    const list = (await res.json()).features || []
    const out = list.map((f) => {
      const p = f.properties || {}
      return {
        lat: f.geometry.coordinates[1],
        lng: f.geometry.coordinates[0],
        title: p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || p.city || '',
        sub: [...new Set([p.name ? p.street : '', p.locality, p.district, p.city, p.state].filter(Boolean))].join(', '),
      }
    }).filter((x, i, all) => x.title && all.findIndex((y) => y.title === x.title && y.sub === x.sub) === i)
    if (out.length || !submit) return out
  } catch (e) {
    if (e?.name === 'AbortError' || !submit) return []
  }
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=uz&q=${encodeURIComponent(q)}`, { signal })
    if (!res.ok) return []
    return (await res.json()).map((x) => ({ lat: Number(x.lat), lng: Number(x.lon), title: x.name || String(x.display_name).split(',')[0], sub: x.display_name }))
  } catch {
    return []
  }
}
