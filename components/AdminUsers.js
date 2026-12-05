'use client'
import { useCallback, useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { Pager } from './Pagination'

// Админ: фойдаланувчилар (серверда 12 тадан).
export default function AdminUsers() {
  const { t, account, blocked, verifiedUsers, blockUser, unblockUser, setUserVerified, dataVersion } = useStore()
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    const r = await api(`/api/admin/verify-user?page=${page}`, { account })
    if (r.ok) { setData(r); setError(false) } else setError(true)
  }, [page, account])

  useEffect(() => { load() }, [load, dataVersion])

  return (
    <div className="admin-list">
      {error && <p className="form-error">{t('loadError')}</p>}
      {data?.users.length === 0 && <p className="admin-empty">{t('adminEmpty')}</p>}
      {(data?.users || []).map((u) => {
        const verified = u.is_verified || (verifiedUsers || []).includes(u.phone)
        return (
          <div className={'admin-row' + (blocked.includes(u.phone) ? ' is-hidden' : '')} key={u.uid || u.phone}>
            <div className="admin-row-main">
              <div className="admin-row-title">
                <span className="admin-avatar">{(u.name || 'U').charAt(0).toUpperCase()}</span>
                {u.name || '—'}
                {u.provider && <span className="admin-tag">{u.provider}</span>}
                {verified && <span className="admin-badge green">{t('adminVerifyUser')}</span>}
                {blocked.includes(u.phone) && <span className="admin-badge red">{t('adminBlocked')}</span>}
              </div>
              <div className="admin-row-meta">{u.phone || '—'}</div>
            </div>
            {u.phone && (
              <div className="admin-row-actions">
                <button className={'btn sm ' + (verified ? 'btn-ghost' : 'btn-verify')} onClick={() => setUserVerified(u.phone, !verified)}>
                  {verified ? t('adminUnverifyUser') : t('adminVerifyUser')}
                </button>
                <button className="btn btn-ghost sm" onClick={() => (blocked.includes(u.phone) ? unblockUser(u.phone) : blockUser(u.phone))}>
                  {blocked.includes(u.phone) ? t('adminUnblock') : t('adminBlock')}
                </button>
              </div>
            )}
          </div>
        )
      })}
      <Pager page={page} hasMore={data?.hasMore} onPage={setPage} />
    </div>
  )
}
