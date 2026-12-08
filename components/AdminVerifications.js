'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'

// Админ: верификация аризалари — ҳужжатлар, тасдиқлаш ёки сабаби билан рад этиш.
export default function AdminVerifications({ onChange }) {
  const { t, account } = useStore()
  const [list, setList] = useState(null)
  const [rejecting, setRejecting] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const r = await api('/api/admin/verifications', { account })
    if (r.ok) setList(r.requests)
    else setNote(r.error === 'verify_not_ready' ? 'verNotReady' : 'shopLoadError')
  }, [account])

  useEffect(() => { load() }, [load])

  const decide = async (id, action) => {
    if (busy) return
    setBusy(true)
    const r = await api('/api/admin/verifications', { account, method: 'POST', body: { id, action, reason } })
    setBusy(false)
    if (r.ok) {
      setRejecting('')
      setReason('')
      setNote(r.notified ? 'verNotified' : 'verNotNotified')
    } else setNote('adminActionFailed')
    load()
    onChange?.()
  }

  return (
    <div className="verify-admin">
      <h3>🛡️ {t('verRequests')}{list ? ` · ${list.length}` : ''}</h3>
      {note && <p className="field-note">{t(note)}</p>}
      {list?.length === 0 && <p className="admin-empty">{t('adminEmpty')}</p>}
      {(list || []).map((r) => (
        <div className="admin-row verify-row" key={r.id}>
          <div className="admin-row-main">
            <div className="admin-row-title"><Link href={'/shop/' + r.shop.slug}>{r.shop.name}</Link></div>
            <div className="admin-row-meta">
              {t('verType_' + r.businessType)} · {t('verStir')}: {r.stir || '—'} · {r.shop.phone} · {r.shop.address || '—'} · {new Date(r.createdAt).toLocaleDateString('ru-RU')}
            </div>
            <div className="verify-docs">
              {[['verDoc', r.document], ['verPhoto', r.photo]].map(([label, url]) => url && (
                <a key={label} href={url} target="_blank" rel="noopener noreferrer">
                  <img loading="lazy" decoding="async" src={url} alt={t(label)} />
                  <span>{t(label)}</span>
                </a>
              ))}
            </div>
            {rejecting === r.id && (
              <input className="verify-reason" value={reason} maxLength={300} autoFocus placeholder={t('verReason')} onChange={(e) => setReason(e.target.value)} />
            )}
          </div>
          <div className="admin-row-actions">
            <button type="button" className="btn btn-verify sm" disabled={busy} onClick={() => decide(r.id, 'approve')}>✅ {t('verApprove')}</button>
            <button
              type="button"
              className="btn btn-ghost sm"
              disabled={busy || (rejecting === r.id && !reason.trim())}
              onClick={() => (rejecting === r.id ? decide(r.id, 'reject') : (setRejecting(r.id), setReason('')))}
            >
              ❌ {t('verReject')}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
