'use client'
import { useCallback, useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'

const TYPE_ICON = { listing: '📄', shop: '🏪', message: '💬', user: '👤', ai: '🤖' }

// Админ: фойдаланувчилар юборган шикоятлар навбати (эълон, дўкон, хабар, фойдаланувчи, AI жавоби).
export default function AdminReports() {
  const { t, account } = useStore()
  const [list, setList] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    const r = await api('/api/admin/reports', { account })
    if (r.ok) { setList(r.reports); setNote('') }
    else { setList([]); setNote(r.error === 'reports_not_ready' ? 'reportsNotReady' : 'adminActionFailed') }
  }, [account])
  useEffect(() => { load() }, [load])

  const act = async (id, action) => {
    if (busy) return
    setBusy(id)
    const r = await api('/api/admin/reports', { account, method: 'POST', body: { id, action } })
    setBusy('')
    if (!r.ok) setNote('adminActionFailed')
    load()
  }

  return (
    <div className="verify-admin">
      <h3>{t('adminReportQueue')}{list ? ` · ${list.length}` : ''}</h3>
      {note && <p className="form-error">{t(note)}</p>}
      {list && list.length === 0 && !note && <p className="admin-empty">{t('adminEmpty')}</p>}
      {(list || []).map((r) => (
        <div className="admin-row" key={r.id}>
          <div className="admin-row-main">
            <div className="admin-row-title">
              {TYPE_ICON[r.type]} {r.type === 'ai' ? t('aiReportItem') : r.listing?.title || r.target}
              <span className="admin-badge yellow">{t('reason_' + r.reason)}</span>
              {r.listing?.hidden && <span className="admin-badge red">{t('adminHidden')}</span>}
            </div>
            <div className="admin-row-meta">{new Date(r.at).toLocaleString('ru-RU')} · {r.type}{r.targetUid ? ' · ' + r.targetUid : ''}</div>
            {r.details && <div className="admin-row-desc">{r.details}</div>}
          </div>
          <div className="admin-row-actions">
            {r.type === 'listing' && <a className="btn btn-ghost sm" href={'/listing/' + r.target} target="_blank" rel="noreferrer">👁️</a>}
            {(r.type === 'listing' || r.type === 'shop') && <button className="btn btn-ghost sm" disabled={!!busy} onClick={() => act(r.id, 'hide')}>{t('adminHide')}</button>}
            {r.targetUid && <button className="btn btn-danger sm" disabled={!!busy} onClick={() => act(r.id, 'ban')}>{t('adminBan')}</button>}
            <button className="btn btn-ghost sm" disabled={!!busy} onClick={() => act(r.id, 'dismiss')}>{t('adminDismiss')}</button>
          </div>
        </div>
      ))}
    </div>
  )
}
