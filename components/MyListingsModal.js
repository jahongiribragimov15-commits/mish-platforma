'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { localize } from '@/lib/translit'
import { StarsDisplay } from './Stars'
import { carTitle, isGoods } from '@/lib/categories'
import { useListings } from '@/lib/useListings'
import { Pager } from './Pagination'

export default function MyListingsModal({ open, onClose }) {
  const { t, lang, account, getStats, getRating, deleteListing, renewListing, refreshData } = useStore()
  const result = useListings(open ? { mine: true } : null)
  const [credits, setCredits] = useState(0)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  // Дўстлар учун берилган бепул TOP ҳуқуқлари.
  useEffect(() => {
    if (!open || !account) return
    let alive = true
    setNote('')
    api('/api/referral', { account }).then((r) => { if (alive) setCredits(r.ok ? r.credits : 0) })
    return () => { alive = false }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const boost = async (id) => {
    setBusy(true)
    const r = await api('/api/referral/boost', { account, method: 'POST', body: { listingId: id } })
    setBusy(false)
    setNote(r.ok ? 'topDone' : 'topFailed')
    if (r.ok) { setCredits((n) => Math.max(0, n - 1)); refreshData() }
  }

  if (!open) return null
  const mine = result.items

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{t('myListingsTitle')}</h2>
          <button className="modal-close" onClick={onClose} aria-label="close">×</button>
        </div>
        <div className="modal-body">
          {note && <p className={note === 'topDone' ? 'form-ok' : 'form-error'}>{t(note)}</p>}
          {result.loading && !mine.length ? <p className="chat-note">⏳ {t('loading')}</p> : result.error ? <p className="form-error">{t(result.error === 'auth' ? 'errRelogin' : 'loadError')}</p> : mine.length === 0 ? (
            <div className="empty small">
              <div className="empty-emoji">📭</div>
              <p>{t('noMyListings')}</p>
            </div>
          ) : (
            <div className="mylist">
              {mine.map((l) => {
                const s = getStats(l.id)
                const r = getRating(l.id)
                const daysLeft = Math.max(0, Math.ceil(((l.expiresAt || 0) - Date.now()) / 86400000))
                const expired = daysLeft <= 0
                const onTop = l.topUntil > Date.now()
                return (
                  <div className="mylist-item" key={l.id}>
                    <div className="mylist-main">
                      <div className="mylist-title">
                        <span className={'type-dot ' + (l.type === 'house' ? 'house' : l.type === 'employer' ? 'employer' : 'work')} />
                        {l.type === 'auto' ? carTitle(l) : isGoods(l.type) || l.type === 'service' ? l.profession : localize(l.name, lang)}
                        {l.urgent && <span className="badge badge-urgent sm">🔥</span>}
                        {onTop && <span className="badge badge-urgent sm">🔥 TOP</span>}
                        {l.verified && <span className="admin-badge green">{t('verifiedBadge')}</span>}
                      </div>
                      <div className="mylist-meta">
                        {localize(l.district, lang)}, {localize(l.region, lang)}
                        {l.type === 'house' ? ` · ${l.rooms} ${t('roomsWord')}` : l.profession && !isGoods(l.type) && l.type !== 'service' ? ` · ${localize(l.profession, lang)}` : ''}
                      </div>
                      <div className="mylist-stats">
                        <span>👁 {s.views} <em>{t('statViews')}</em></span>
                        <span>📞 {s.calls} <em>{t('statCalls')}</em></span>
                        <span className="mylist-rating">
                          {r.count > 0 ? <><StarsDisplay value={r.avg} size={13} /> {r.avg}</> : <em>{t('badgeNew')}</em>}
                        </span>
                        <span className={'mylist-days' + (expired ? ' expired' : daysLeft <= 5 ? ' soon' : '')}>
                          {expired ? `⌛ ${t('expired')}` : `📅 ${t('daysActive', { n: daysLeft })}`}
                        </span>
                      </div>
                    </div>
                    <div className="mylist-actions">
                      {credits > 0 && !onTop && !expired && !l.urgent && !l.hidden && (
                        <button className="btn-renew urgent" disabled={busy} onClick={() => boost(l.id)}>🔥 {t('topBoost', { n: credits })}</button>
                      )}
                      {!l.urgent && (
                        <button className={'btn-renew' + (expired ? ' urgent' : '')} onClick={() => renewListing(l.id)} title={t('renew')}>
                          ♻️ {t('renew')}
                        </button>
                      )}
                      <button className="btn-delete" onClick={() => deleteListing(l.id)} title={t('delete')}>🗑️</button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <Pager page={result.page} pages={result.pages} onPage={result.setPage} />
        </div>
      </div>
    </div>
  )
}
