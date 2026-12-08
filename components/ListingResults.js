'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import ListingCard from './ListingCard'
import ListingDetail from './ListingDetail'
import { Pager } from './Pagination'
import { GridSkeleton } from './Skeleton'

export const LIST_ERRORS = { v8_not_ready: 'v8NotReady', not_configured: 'errConfig', network: 'errNetwork', auth: 'errRelogin' }

// Карточка босилганда тўлиқ эълон рўйхат устида очилади; телефоннинг «орқага» тугмаси уни ёпади.
export function useListingOverlay() {
  const [open, setOpen] = useState(null)
  useEffect(() => {
    if (!open) return undefined
    // Next.js'нинг ички ҳолати сақланиши учун мавжуд state кенгайтирилади.
    window.history.pushState({ ...window.history.state, mishListing: open.id }, '')
    const onPop = () => setOpen(null)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [open?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => {
    if (window.history.state?.mishListing) window.history.back()
    else setOpen(null)
  }
  return { open, setOpen, close }
}

// Серверда саҳифаланган эълонлар: ихчам 2 устунли панжара.
export default function ListingResults({ result, onOpenReviews, onCart, onNeedLogin, empty }) {
  const { t } = useStore()
  const overlay = useListingOverlay()
  const { items, loading, error, page, pages, setPage } = result
  if (error) return <p className="form-error">{t(LIST_ERRORS[error] || 'loadError')}</p>
  if (loading && !items.length) return <GridSkeleton count={6} />
  if (!items.length && page === 1) return empty || <p className="chat-note">{t('noResults')}</p>
  // Ойна очиқ пайтда рўйхат янгиланса ҳам, янги маълумот кўрсатилади.
  const current = overlay.open && (items.find((l) => l.id === overlay.open.id) || overlay.open)
  return (
    <>
      <div className={'lgrid' + (loading ? ' is-loading' : '')}>
        {items.map((l) => <ListingCard key={l.id} listing={l} onOpen={overlay.setOpen} onNeedLogin={onNeedLogin} />)}
      </div>
      <Pager page={page} pages={pages} onPage={setPage} />
      {current && (
        <ListingDetail listing={current} overlay onClose={overlay.close} onOpenReviews={onOpenReviews} onCart={onCart} onNeedLogin={onNeedLogin} />
      )}
    </>
  )
}
