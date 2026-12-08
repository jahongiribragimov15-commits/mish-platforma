'use client'
import { useStore } from '@/lib/store'
import ListingCard from './ListingCard'
import { Pager } from './Pagination'
import { GridSkeleton } from './Skeleton'

export const LIST_ERRORS = { v8_not_ready: 'v8NotReady', not_configured: 'errConfig', network: 'errNetwork', auth: 'errRelogin' }

// Серверда саҳифаланган эълонлар панжараси.
export default function ListingResults({ result, onOpenReviews, onCart, onNeedLogin, empty }) {
  const { t } = useStore()
  const { items, loading, error, page, pages, setPage } = result
  if (error) return <p className="form-error">{t(LIST_ERRORS[error] || 'loadError')}</p>
  if (loading && !items.length) return <GridSkeleton count={6} />
  if (!items.length && page === 1) return empty || <p className="chat-note">{t('noResults')}</p>
  return (
    <>
      <div className={'grid' + (loading ? ' is-loading' : '')}>
        {items.map((l) => <ListingCard key={l.id} listing={l} onOpenReviews={onOpenReviews} onCart={onCart} onNeedLogin={onNeedLogin} />)}
      </div>
      <Pager page={page} pages={pages} onPage={setPage} />
    </>
  )
}
