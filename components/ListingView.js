'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import PageShell from './PageShell'
import ListingDetail from './ListingDetail'
import ReviewsModal from './ReviewsModal'
import SeoSummary from './SeoSummary'
import { useListings } from '@/lib/useListings'
import { GridSkeleton } from './Skeleton'
import { keepPage } from '@/lib/localdb'

// Улашилган ҳавола орқали очиладиган битта эълон.
function Single({ id, summary }) {
  const { t } = useStore()
  const [review, setReview] = useState(null)
  const { items, loading } = useListings({ ids: id })
  const listing = items[0]
  useEffect(() => { keepPage('/listing/' + id) }, [id])

  if (!listing) {
    return loading
      ? (summary ? <SeoSummary summary={summary} /> : <GridSkeleton count={1} />)
      : <div className="empty"><h3>{t('noResults')}</h3><Link className="btn btn-primary" href="/">{t('navHome')}</Link></div>
  }
  return (
    <section className="section">
      <ListingDetail listing={listing} onOpenReviews={setReview} />
      <ReviewsModal open={!!review} listing={review} onClose={() => setReview(null)} />
    </section>
  )
}

export default function ListingView({ id, summary }) {
  // Пастда эълоннинг ўз «Qo'ng'iroq / Chat» панели бор — навигация панели кўрсатилмайди.
  return <PageShell nav={false}>{() => <Single id={id} summary={summary} />}</PageShell>
}
