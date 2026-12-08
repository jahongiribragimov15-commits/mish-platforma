'use client'
// ❤️ Лайклар: дўкон товарлари (listing) ва историялари (story).
// Ҳолат бутун сайт учун битта: кўринган карточкалар бир сўровда текширилади (100 тадан).
import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { useStore } from './store'
import { api } from './api'

const state = { uid: '', liked: new Map(), counts: new Map(), version: 0 }
const listeners = new Set()
const queue = { listing: new Set(), story: new Set() }
let timer = null
let account = null

const emit = () => { state.version++; listeners.forEach((f) => f()) }
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f) }
const snapshot = () => state.version

function reset(uid) {
  state.uid = uid
  state.liked = new Map()
  state.counts = new Map()
  queue.listing.clear()
  queue.story.clear()
  emit()
}

async function flush() {
  timer = null
  const uid = state.uid
  for (const kind of Object.keys(queue)) {
    const ids = [...queue[kind]]
    queue[kind].clear()
    for (let i = 0; i < ids.length; i += 100) {
      const part = ids.slice(i, i + 100)
      const r = await api(`/api/likes?kind=${kind}&ids=${part.map(encodeURIComponent).join(',')}`, { account })
      if (state.uid !== uid) return
      const yes = new Set(r.ok ? r.liked || [] : [])
      for (const id of part) state.liked.set(kind + ':' + id, yes.has(id))
      emit()
    }
  }
}

function request(kind, id) {
  const key = kind + ':' + id
  if (state.liked.has(key)) return
  state.liked.set(key, null) // текширилмоқда
  queue[kind].add(id)
  if (!timer) timer = setTimeout(flush, 80)
}

// { liked, count, toggle } — тугма дарҳол ўзгаради; сервер рад этса орқага қайтади.
export function useLike(kind, id, initial = 0) {
  const { account: acc, myUid, hydrated } = useStore()
  useSyncExternalStore(subscribe, snapshot, snapshot)
  const uid = myUid || ''
  const key = kind + ':' + id
  account = acc

  useEffect(() => {
    if (!hydrated) return
    if (state.uid !== uid) reset(uid)
    if (uid && id) request(kind, id)
  }, [hydrated, uid, kind, id])

  const mine = state.uid === uid
  const liked = mine && state.liked.get(key) === true
  const count = mine && state.counts.has(key) ? state.counts.get(key) : Number(initial) || 0

  const toggle = useCallback(async () => {
    const was = state.liked.get(key) === true
    const before = state.counts.has(key) ? state.counts.get(key) : Number(initial) || 0
    state.liked.set(key, !was)
    state.counts.set(key, Math.max(0, before + (was ? -1 : 1)))
    emit()
    const r = was
      ? await api(`/api/likes?kind=${kind}&id=${encodeURIComponent(id)}`, { account: acc, method: 'DELETE' })
      : await api('/api/likes', { account: acc, method: 'POST', body: { kind, id } })
    if (!r.ok) {
      state.liked.set(key, was)
      state.counts.set(key, before)
    } else if (typeof r.count === 'number') {
      state.counts.set(key, r.count)
    }
    emit()
    return { ...r, liked: r.ok ? !was : was }
  }, [key, kind, id, initial, acc])

  return { liked, count, toggle }
}

// 1 234 · 12,5K · 120K
export function compactNumber(n) {
  const num = Math.max(0, Number(n) || 0)
  if (num >= 10000) return (num / 1000).toFixed(num >= 100000 ? 0 : 1).replace('.', ',') + 'K'
  return num.toLocaleString('ru-RU')
}
