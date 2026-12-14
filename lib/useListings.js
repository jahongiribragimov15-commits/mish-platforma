'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from './api'
import { fromRow } from './fromRow'
import { cached, remember, cachedListings, localOwner } from './swr'
import { useOnline } from './net'
import { useStore } from './store'

// Фильтр объектидан сўров сатри: бўш қийматлар ташлаб юборилади.
export function listingQuery(params) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params || {})) {
    if (v === true) q.set(k, '1')
    else if (v !== undefined && v !== null && v !== false && v !== '') q.set(k, String(v))
  }
  return q.toString()
}

// Серверда саҳифаланган эълонлар (12 тадан). params=null бўлса сўров юборилмайди.
export function useListings(params) {
  const { account, hydrated, dataVersion, decorate, blocked, blockedSet } = useStore()
  const query = params ? listingQuery(params) : null
  const [state, setState] = useState({ key: query, page: 1 })
  const page = state.key === query ? state.page : 1
  const [data, setData] = useState({ rows: [], total: 0, pages: 1, loading: true, error: '', query: null })
  const request = useRef(0)
  const [again, setAgain] = useState(0) // интернет қайтди — рўйхат янгиланади
  useOnline(() => setAgain((n) => n + 1))

  useEffect(() => {
    if (!hydrated || query === null) return
    const id = ++request.current
    // Очиқ рўйхат кириш белгисисиз сўралади: Authorization бор сўровни Vercel CDN кешламайди.
    // Ўзи эълон қўшган/ўзгартирган бўлса (dataVersion — ўша вақт), 90 сония кешни четлаб ўтамиз.
    const personal = !!(params.mine || params.admin)
    const fresh = !personal && dataVersion && Date.now() - dataVersion < 90000 ? `&fresh=${dataVersion}` : ''
    const apply = (r) => setData({ rows: r.listings.map(fromRow), total: r.total, pages: r.pages, loading: false, error: '', query })
    // Кеш: олдинги жавоб дарҳол кўрсатилади, янгиси орқада юкланади (админ рўйхати кешланмайди).
    const key = params.admin ? '' : `listings:${account?.uid || account?.authId || ''}:${query}:${page}`
    const hit = key ? cached(key, dataVersion) : null
    if (hit) apply(hit)
    else setData((d) => ({ ...d, loading: true }))
    const timer = setTimeout(async () => {
      const by = localOwner()
      const r = await api(`/api/listings?${query}&page=${page}${fresh}`, { account: personal ? account : undefined })
      if (r.ok && key) remember(key, { listings: r.listings, total: r.total, pages: r.pages }, by)
      if (id !== request.current) return
      if (r.ok) apply(r)
      else if (!hit) {
        // Интернет йўқ: телефонда сақлангани кўрсатилади.
        const old = r.error === 'network' && key ? cached(key) : null
        const rows = !old && r.error === 'network' && params.ids && !params.admin ? cachedListings(String(params.ids).split(',')) : []
        if (old) apply(old)
        else if (rows.length) apply({ listings: rows, total: rows.length, pages: 1 })
        else setData({ rows: [], total: 0, pages: 1, loading: false, error: r.error || 'network', query })
      }
    }, params.q ? 250 : 0)
    return () => clearTimeout(timer)
  }, [query, page, hydrated, dataVersion, again, account?.uid, account?.authId]) // eslint-disable-line react-hooks/exhaustive-deps

  const admin = !!params?.admin || !!params?.mine
  const items = useMemo(
    // Фойдаланувчи блоклаган одамнинг эълонлари дарҳол яширилади.
    () => data.rows.map(decorate).filter((l) => admin || (!l.hidden && !blocked.includes(l.phone) && !(l.ownerKey && blockedSet.has(l.ownerKey)))),
    [data.rows, decorate, blocked, blockedSet, admin]
  )

  return {
    items,
    // Яширилган (блок/шикоят) эълонлар саноқдан ҳам айрилади.
    total: Math.max(items.length, data.total - (data.rows.length - items.length)),
    pages: data.pages,
    page,
    loading: query !== null && (data.loading || data.query !== query),
    error: data.error,
    setPage: (p) => { setState({ key: query, page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }) },
  }
}
