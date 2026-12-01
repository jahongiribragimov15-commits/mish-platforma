'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { localize } from '@/lib/translit'
import { StarsDisplay, StarsInput } from './Stars'

export default function ReviewsModal({ open, listing, onClose }) {
  const { t, lang, getReviews, getRating, addReview, account } = useStore()
  const [stars, setStars] = useState(5)
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(account?.name || '')
    setStars(5)
    setText('')
    setDone(false)
  }, [open, account])

  if (!open || !listing) return null

  const reviews = getReviews(listing.id)
  const rating = getRating(listing.id)

  const submit = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    addReview(listing.id, { name: name.trim() || 'Foydalanuvchi', stars, text: text.trim() })
    setText('')
    setStars(5)
    setDone(true)
    setTimeout(() => setDone(false), 2500)
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-review" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{t('reviewTitle')}</h2>
          <button className="modal-close" onClick={onClose} aria-label="close">×</button>
        </div>

        <div className="modal-body">
          <div className="review-summary">
            <div className="review-score">{rating.count > 0 ? rating.avg : '—'}</div>
            <div className="review-summary-info">
              <StarsDisplay value={rating.avg} size={20} />
              <span>
                {listing.name ? localize(listing.name, lang) + ' · ' : ''}
                {rating.count > 0 ? `${rating.count} ${t('reviewsCount')}` : t('noReviews')}
              </span>
            </div>
          </div>

          <div className="review-list">
            {reviews.length === 0 ? (
              <p className="review-empty">{t('noReviews')}</p>
            ) : (
              reviews.map((r) => (
                <div className="review-item" key={r.id}>
                  <div className="review-item-head">
                    <span className="review-avatar">{(r.name || 'U').charAt(0).toUpperCase()}</span>
                    <div>
                      <strong>{localize(r.name, lang)}</strong>
                      <StarsDisplay value={r.stars} size={13} />
                    </div>
                  </div>
                  <p>{localize(r.text, lang)}</p>
                </div>
              ))
            )}
          </div>

          <form className="review-form" onSubmit={submit}>
            <div className="field">
              <span className="field-label">{t('starsSelect')}</span>
              <StarsInput value={stars} onChange={setStars} />
            </div>
            <label className="field">
              <span className="field-label">{t('yourName')}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ali Valiyev" />
            </label>
            <label className="field">
              <span className="field-label">{t('yourReview')}</span>
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder="..." />
            </label>
            {done && <p className="form-ok">✅ {t('thanks')}</p>}
            <button type="submit" className="btn btn-primary">{t('sendReview')}</button>
          </form>
        </div>
      </div>
    </div>
  )
}
