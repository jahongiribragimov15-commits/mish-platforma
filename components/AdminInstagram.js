'use client'
import { useCallback, useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { BrandIcon } from './Icon'

// v18.2: Instagram жавоб бермаганда тушган тасдиқлаш сўровлари — админ био'даги MIS-кодни кўриб тасдиқлайди.
export default function AdminInstagram() {
  const { t, account } = useStore()
  const [claims, setClaims] = useState(null)
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    const r = await api('/api/admin/instagram', { account })
    setClaims(r.ok ? r.claims : [])
  }, [account])

  useEffect(() => { load() }, [load])

  const decide = async (uid, approve) => {
    setBusy(uid)
    await api('/api/admin/instagram', { account, method: 'POST', body: { uid, approve } })
    setBusy('')
    load()
  }

  if (!claims?.length) return null
  return (
    <section className="admin-ig">
      <h3>{t('adminIgTitle')} · {claims.length}</h3>
      <p className="field-hint">{t('adminIgHint')}</p>
      <div className="admin-list">
        {claims.map((c) => (
          <div className="admin-row" key={c.uid}>
            <div className="admin-row-main">
              <div className="admin-row-title">
                <BrandIcon name="instagram" size={22} />
                <a href={'https://www.instagram.com/' + encodeURIComponent(c.instagram) + '/'} target="_blank" rel="noopener noreferrer">@{c.instagram}</a>
                <code className="admin-ig-code">{c.code}</code>
              </div>
              <div className="admin-row-meta">{c.name || c.uid} · {new Date(c.createdAt).toLocaleString()}</div>
            </div>
            <div className="admin-row-actions">
              <button type="button" className="btn btn-verify sm" disabled={busy === c.uid} onClick={() => decide(c.uid, true)}>{t('adminApprove')}</button>
              <button type="button" className="btn btn-ghost sm" disabled={busy === c.uid} onClick={() => decide(c.uid, false)}>{t('adminReject')}</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
