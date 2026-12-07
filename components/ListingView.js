'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import PageShell from './PageShell'
import ListingCard from './ListingCard'
import ReviewsModal from './ReviewsModal'
import SeoSummary from './SeoSummary'
import { useListings } from '@/lib/useListings'
import { GridSkeleton } from './Skeleton'

// Улашилган ҳавола орқали очиладиган битта эълон.
function Single({ id, summary }) {
  const { t } = useStore()
  const [review, setReview] = useState(null)
  const { items, loading } = useListings({ ids: id })
  const listing = items[0]

  if (!listing) {
    return loading
      ? (summary ? <SeoSummary summary={summary} /> : <GridSkeleton count={1} />)
      : <div className="empty"><div className="empty-emoji">📭</div><h3>{t('noResults')}</h3><Link className="btn btn-primary" href="/">{t('backHome')}</Link></div>
  }
  return (
    <section className="section">
      <div className="single-card"><ListingCard listing={listing} onOpenReviews={setReview} /></div>
      <ReviewsModal open={!!review} listing={review} onClose={() => setReview(null)} />
    </section>
  )
}

export default function ListingView({ id, summary }) {
  return <PageShell>{() => <Single id={id} summary={summary} />}</PageShell>
}
