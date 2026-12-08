'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from './api'
import { fromRow } from './fromRow'
import { cached, remember } from './swr'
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

  useEffect(() => {
    if (!hydrated || query === null) return
    const id = ++request.current
    const apply = (r) => setData({ rows: r.listings.map(fromRow), total: r.total, pages: r.pages, loading: false, error: '', query })
    // Кеш: олдинги жавоб дарҳол кўрсатилади, янгиси орқада юкланади (админ рўйхати кешланмайди).
    const key = params.admin ? '' : `listings:${account?.uid || account?.authId || ''}:${dataVersion}:${query}:${page}`
    const hit = key ? cached(key) : null
    if (hit) apply(hit)
    else setData((d) => ({ ...d, loading: true }))
    const timer = setTimeout(async () => {
      const r = await api(`/api/listings?${query}&page=${page}`, { account })
      if (r.ok && key) remember(key, { listings: r.listings, total: r.total, pages: r.pages })
      if (id !== request.current) return
      if (r.ok) apply(r)
      else if (!hit) setData({ rows: [], total: 0, pages: 1, loading: false, error: r.error || 'network', query })
    }, params.q ? 250 : 0)
    return () => clearTimeout(timer)
  }, [query, page, hydrated, dataVersion, account?.uid, account?.authId]) // eslint-disable-line react-hooks/exhaustive-deps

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
