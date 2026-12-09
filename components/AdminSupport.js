'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import Icon from './Icon'
import { Avatar } from './ChatModal'

const when = (v) => {
  const d = new Date(v)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
}

// v1.2: админ — «🆘 Qo'llab-quvvatlash» ёзишмалари. «Javob berish» чатни «MIŞ Support» номидан очади.
export default function AdminSupport() {
  const { t, account } = useStore()
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const r = await api('/api/support', { account })
    if (r.ok) { setList(r.threads || []); setErr('') } else setErr(t(r.status === 403 ? 'adminRelogin' : 'chatError'))
  }, [account, t])

  useEffect(() => {
    load()
    const id = setInterval(() => { if (document.visibilityState === 'visible') load() }, 15000)
    return () => clearInterval(id)
  }, [load])

  return (
    <section className="admin-sos">
      <div className="admin-sos-head">
        <h3>🆘 {t('supportInbox')}</h3>
        <button type="button" className="btn btn-ghost sm" onClick={load}><Icon name="undo" size={15} /> {t('vwRefresh')}</button>
      </div>
      <p className="admin-sos-sub">{t('supportInboxSub')}</p>
      {err && <p className="form-error">{err}</p>}
      {list === null && !err && <p className="chat-note">…</p>}
      {list && list.length === 0 && <p className="chat-note">{t('supportInboxEmpty')}</p>}
      <div className="admin-sos-list">
        {(list || []).map((x) => (
          <Link key={x.uid} className={'admin-sos-row' + (x.unread ? ' unread' : '')} href={`/?support=${encodeURIComponent(x.uid)}&name=${encodeURIComponent(x.name || '')}`}>
            <Avatar name={x.name || 'MIŞ'} size={42} />
            <span className="admin-sos-text">
              <strong>{x.name || 'MIŞ'}</strong>
              <em>{x.last}</em>
            </span>
            <span className="admin-sos-side">
              <span>{when(x.at)}</span>
              {x.unread > 0 ? <b className="count-badge">{x.unread}</b> : x.answered ? <i className="admin-sos-ok">✓</i> : <i className="admin-sos-wait">AI</i>}
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
