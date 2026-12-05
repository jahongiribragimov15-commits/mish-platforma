'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import PageShell from './PageShell'
import ListingCard from './ListingCard'
import ReviewsModal from './ReviewsModal'

// Улашилган ҳавола орқали очиладиган битта эълон.
function Single({ id }) {
  const { t, visibleListings, listingsLoaded } = useStore()
  const [review, setReview] = useState(null)
  const listing = visibleListings.find((l) => l.id === id)

  if (!listing) {
    return listingsLoaded
      ? <div className="empty"><div className="empty-emoji">📭</div><h3>{t('noResults')}</h3><Link className="btn btn-primary" href="/">{t('backHome')}</Link></div>
      : <p className="chat-note">⏳</p>
  }
  return (
    <section className="section">
      <div className="single-card"><ListingCard listing={listing} onOpenReviews={setReview} /></div>
      <ReviewsModal open={!!review} listing={review} onClose={() => setReview(null)} />
    </section>
  )
}

export default function ListingView({ id }) {
  return <PageShell>{() => <Single id={id} />}</PageShell>
}
