'use client'
import { useState } from 'react'
import { useStore } from '@/lib/store'
import { PAGE_SIZE } from '@/lib/shops'

// Рўйхатни 12 тадан бўлиб кўрсатиш. resetKey ўзгарса (фильтр) — 1-саҳифа.
export function usePaged(items, resetKey = '') {
  const [state, setState] = useState({ key: resetKey, page: 1 })
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const page = Math.min(pages, state.key === resetKey ? state.page : 1)
  return {
    page,
    pages,
    shown: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    setPage: (p) => { setState({ key: resetKey, page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }) },
  }
}

export function Pager({ page, hasMore, pages, onPage }) {
  const { t } = useStore()
  const next = pages ? page < pages : hasMore
  if (page <= 1 && !next) return null
  return (
    <nav className="pager">
      <button type="button" className="btn btn-ghost sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>← {t('pagePrev')}</button>
      <span>{page}{pages ? ' / ' + pages : ''}</span>
      <button type="button" className="btn btn-ghost sm" disabled={!next} onClick={() => onPage(page + 1)}>{t('pageNext')} →</button>
    </nav>
  )
}
