'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import Icon from './Icon'

// Профилдаги обуналар рўйхати.
export default function SavedSearches() {
  const { t, account } = useStore()
  const [alerts, setAlerts] = useState([])

  useEffect(() => {
    let alive = true
    api('/api/alerts', { account }).then((r) => { if (alive && r.ok) setAlerts(Array.isArray(r.alerts) ? r.alerts : []) })
    return () => { alive = false }
  }, [account?.uid, account?.authId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!alerts.length) return null

  const remove = async (id) => {
    const r = await api('/api/alerts?id=' + id, { account, method: 'DELETE' })
    if (r.ok) setAlerts((list) => list.filter((a) => a.id !== id))
  }

  return (
    <div className="ref-box">
      <strong className="ref-title"><Icon name="bell" size={18} /> {t('alertMine')}</strong>
      {alerts.map((a) => (
        <div className="alert-row" key={a.id}>
          <span>{a.label}</span>
          <button type="button" className="btn-delete" onClick={() => remove(a.id)} aria-label={t('delete')}><Icon name="trash" size={18} /></button>
        </div>
      ))}
    </div>
  )
}
