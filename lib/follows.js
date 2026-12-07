'use client'
// Дўконларга обуна: бутун сайт учун битта ҳолат (бир марта юкланади, ҳамма тугма бир хил кўради).
import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { useStore } from './store'
import { api } from './api'

const EMPTY = new Set()
let state = { uid: '', ids: EMPTY, loaded: false, notReady: false }
const listeners = new Set()
let pending = null

const set = (patch) => {
  state = { ...state, ...patch }
  listeners.forEach((f) => f())
}
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f) }
const snapshot = () => state

function load(account, uid) {
  if (!uid) { if (state.uid || !state.loaded) set({ uid: '', ids: EMPTY, loaded: true, notReady: false }); return }
  if (state.uid === uid && (state.loaded || pending)) return
  set({ uid, ids: EMPTY, loaded: false, notReady: false })
  pending = api('/api/subscriptions', { account })
    .then((r) => { if (state.uid === uid) set({ ids: new Set(r.ok ? r.shops || [] : []), loaded: true, notReady: !!r.notReady }) })
    .finally(() => { pending = null })
}

export function useFollows() {
  const { account, myUid, hydrated, lang } = useStore()
  const snap = useSyncExternalStore(subscribe, snapshot, snapshot)

  // Ҳолат йўқолса ёки бошқа аккаунтга ўтилса — қайта юкланади (load ўзи такрорланишдан сақлайди).
  useEffect(() => { if (hydrated) load(account, myUid || '') }, [hydrated, myUid, snap.uid, snap.loaded]) // eslint-disable-line react-hooks/exhaustive-deps

  // Тугма дарҳол ўзгаради; сервер рад этса — орқага қайтади.
  const toggle = useCallback(async (shopId) => {
    const was = state.ids.has(shopId)
    const flip = (on) => {
      const ids = new Set(state.ids)
      if (on) ids.add(shopId)
      else ids.delete(shopId)
      set({ ids })
    }
    flip(!was)
    const r = was
      ? await api('/api/subscriptions?shopId=' + encodeURIComponent(shopId), { account, method: 'DELETE' })
      : await api('/api/subscriptions', { account, method: 'POST', body: { shopId, lang } })
    if (!r.ok) flip(was)
    return { ...r, following: r.ok ? !was : was }
  }, [account, lang])

  const mine = snap.uid === (myUid || '')
  const ids = mine ? snap.ids : EMPTY
  return { ids, loaded: mine && snap.loaded, notReady: snap.notReady, isFollowing: (id) => ids.has(id), toggle }
}

// «12 обуначи» — тилга мос кўплик шакли.
export function followersText(t, lang, n) {
  const num = Number(n) || 0
  const value = num >= 10000 ? (num / 1000).toFixed(num >= 100000 ? 0 : 1).replace('.', ',') + 'K' : num.toLocaleString('ru-RU')
  let form = 'Many'
  if (lang === 'en') form = num === 1 ? 'One' : 'Many'
  if (lang === 'ru') {
    const a = num % 10
    const b = num % 100
    form = a === 1 && b !== 11 ? 'One' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'Few' : 'Many'
  }
  return t('followers' + form, { n: value })
}
