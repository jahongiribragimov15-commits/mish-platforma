'use client'
import { useStore } from '@/lib/store'
import { localize } from '@/lib/translit'
import { StarsDisplay } from './Stars'
import { carTitle, isGoods } from '@/lib/categories'
import { useListings } from '@/lib/useListings'
import { Pager } from './Pagination'

export default function MyListingsModal({ open, onClose }) {
  const { t, lang, getStats, getRating, deleteListing, renewListing } = useStore()
  const result = useListings(open ? { mine: true } : null)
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
                return (
                  <div className="mylist-item" key={l.id}>
                    <div className="mylist-main">
                      <div className="mylist-title">
                        <span className={'type-dot ' + (l.type === 'house' ? 'house' : l.type === 'employer' ? 'employer' : 'work')} />
                        {l.type === 'auto' ? carTitle(l) : isGoods(l.type) ? l.profession : localize(l.name, lang)}
                        {l.urgent && <span className="badge badge-urgent sm">🔥</span>}
                        {l.verified && <span className="admin-badge green">{t('verifiedBadge')}</span>}
                      </div>
                      <div className="mylist-meta">
                        {localize(l.district, lang)}, {localize(l.region, lang)}
                        {l.type === 'house' ? ` · ${l.rooms} ${t('roomsWord')}` : l.profession && !isGoods(l.type) ? ` · ${localize(l.profession, lang)}` : ''}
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
