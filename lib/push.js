'use client'
// v1.6: Web Push — шу қурилмани билдиришномаларга улаш (VAPID калити сервердан олинади).
import { api } from './api'

const STATE_KEY = 'mish_push' // { uid, endpoint, lang, at } — охирги марта серверга ёзилгани
const OFF_KEY = 'mish_push_off' // фойдаланувчи менюдан ўзи ўчирган
const RESYNC_MS = 86400000

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true

// 'on' | 'ask' (рухсат сўраш мумкин) | 'off' (ўзи ўчирган) | 'denied' | 'install' (iPhone: аввал экранга қўшиш) | 'none'
export function pushState() {
  if (typeof window === 'undefined') return 'none'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isIOS() && !standalone() ? 'install' : 'none'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') return 'ask'
  // Рухсат бор, лекин обуна серверга ёзилмаган бўлса — «ёқилган» дейилмайди.
  return !turnedOff() && read() ? 'on' : 'off'
}
const turnedOff = () => { try { return !!localStorage.getItem(OFF_KEY) } catch { return false } }

const toBytes = (b64) => Uint8Array.from(atob((b64 + '==='.slice((b64.length + 3) % 4)).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const sameKey = (buf, key) => {
  if (!buf) return false
  const a = new Uint8Array(buf)
  return a.length === key.length && a.every((v, i) => v === key[i])
}

// Чиқиш ва қайта кириш устма-уст тушса, амаллар бирин-кетин бажарилади.
let line = Promise.resolve()
const inLine = (fn) => { const run = line.then(fn, fn); line = run.catch(() => {}); return run }

const read = () => { try { return JSON.parse(localStorage.getItem(STATE_KEY) || 'null') } catch { return null } }
const write = (v) => { try { if (v) localStorage.setItem(STATE_KEY, JSON.stringify(v)); else localStorage.removeItem(STATE_KEY) } catch {} ; window.dispatchEvent(new Event('mish-push-state')) }

// ready баъзан ҳеч қачон келмайди (service worker рўйхатдан ўтмаган) — шунинг учун вақт чегараси билан.
const registration = () => Promise.race([
  navigator.serviceWorker.ready,
  new Promise((_, reject) => setTimeout(() => reject(new Error('sw')), 10000)),
])

// Сервер push'га тайёрми (жадвал ва калитлар бор). Тайёр бўлмаса баннер кўрсатилмайди.
export const pushKey = (account) => api('/api/push', { account })

// Ҳозирги аккаунт: кутиш пайтида чиқиб кетилса, эски аккаунт обунаси қайта ёзилмайди.
let current = ''
const stale = { ok: false, error: 'dismissed' }

async function subscribe(account, uid, lang, key) {
  const reg = await registration()
  if (current !== uid) return stale
  const bytes = toBytes(key)
  let sub = await reg.pushManager.getSubscription()
  if (sub && !sameKey(sub.options?.applicationServerKey, bytes)) { await sub.unsubscribe().catch(() => {}); sub = null }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })
  if (current !== uid) return stale
  const r = await api('/api/push', { account, method: 'POST', body: { subscription: sub.toJSON(), lang } })
  if (r.ok) write({ uid, endpoint: sub.endpoint, lang, at: Date.now() })
  return r
}

// Тугма босилганда чақирилади (iPhone рухсатни фақат босишда сўрайди — шунинг учун у биринчи келади).
export async function enablePush(account, uid, lang) {
  current = uid
  try {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return { ok: false, error: permission === 'denied' ? 'denied' : 'dismissed' }
    const k = await pushKey(account)
    if (!k.ok) return k
    const r = await inLine(() => subscribe(account, uid, lang, k.key))
    if (r.ok) { try { localStorage.removeItem(OFF_KEY) } catch {} }
    return r
  } catch {
    return { ok: false, error: 'push_failed' }
  }
}

// Илова очилганда: рухсат берилган бўлса, обуна жорий аккаунт ва тилга мослаб турилади (кунига бир марта).
export async function syncPush(account, uid, lang) {
  current = uid
  if (!uid || turnedOff() || !['on', 'off'].includes(pushState())) return
  try {
    const last = read()
    if (last && last.uid === uid && last.lang === lang && Date.now() - last.at < RESYNC_MS) return
    const k = await pushKey(account)
    if (k.ok) await inLine(() => subscribe(account, uid, lang, k.key))
  } catch {}
}

// Ўчириш: қурилмадаги обуна бекор қилинади, шунда сервер жавоб бермаса ҳам push келмайди (эскиси 410 билан ўчади).
// off — фойдаланувчи менюдан ўчирди.
export function disablePush(account, off = false) {
  current = ''
  write(null)
  if (off) { try { localStorage.setItem(OFF_KEY, '1') } catch {} }
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return Promise.resolve()
  return inLine(async () => {
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager?.getSubscription()
    if (!sub) return
    await Promise.all([sub.unsubscribe(), account && api('/api/push', { account, method: 'DELETE', body: { endpoint: sub.endpoint } })])
  }).catch(() => {})
}

// Чат очилса, унинг билдиришномаси экрандан олинади.
export async function clearNotes(test) {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    const list = (await reg?.getNotifications?.()) || []
    list.filter((n) => test(n.tag || '')).forEach((n) => n.close())
  } catch {}
}
