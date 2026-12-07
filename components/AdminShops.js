'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { Pager } from './Pagination'
import AdminVerifications from './AdminVerifications'

// Админ: дўконларни тасдиқлаш ва яшириш.
export default function AdminShops() {
  const { t, account } = useStore()
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const r = await api(`/api/shops?admin=1&page=${page}`, { account })
    if (r.ok) setData(r)
    else setError(r.error === 'shops_not_ready' ? 'shopsNotReady' : 'shopLoadError')
  }, [page, account])

  useEffect(() => { load() }, [load])

  const patch = async (slug, body) => {
    const r = await api('/api/shops/' + slug, { account, method: 'PATCH', body })
    setError(r.ok ? '' : 'adminActionFailed')
    load()
  }

  return (
    <div className="admin-list">
      <AdminVerifications onChange={load} />
      {error && <p className="form-error">{t(error)}</p>}
      {data?.shops.length === 0 && <p className="admin-empty">{t('adminEmpty')}</p>}
      {(data?.shops || []).map((s) => (
        <div className={'admin-row' + (s.hidden ? ' is-hidden' : '')} key={s.id}>
          <div className="admin-row-main">
            <div className="admin-row-title">
              <Link href={'/shop/' + s.slug}>{s.name}</Link>
              {s.verified && <span className="admin-badge green">✓ {t('shopVerified')}</span>}
              {s.hidden && <span className="admin-badge red">{t('adminHidden')}</span>}
            </div>
            <div className="admin-row-meta">/shop/{s.slug} · {s.address || '—'}</div>
          </div>
          <div className="admin-row-actions">
            <button className={'btn sm ' + (s.verified ? 'btn-ghost' : 'btn-verify')} onClick={() => patch(s.slug, { verified: !s.verified })}>
              {s.verified ? t('adminUnverify') : t('adminVerify')}
            </button>
            <button className="btn btn-ghost sm" onClick={() => patch(s.slug, { hidden: !s.hidden })}>{s.hidden ? t('adminShow') : t('adminHide')}</button>
          </div>
        </div>
      ))}
      <Pager page={page} hasMore={data?.hasMore} onPage={setPage} />
    </div>
  )
}
